import express from "express";
import multer from "multer";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { auth } from "../middleware/auth.js";
import CostItem from "../models/CostItem.js";
import Upload from "../models/Upload.js";
import { parseAwsCostCsv } from "../utils/parseCsv.js";
import mongoose from "mongoose";
import { broadcast } from '../sse.js';

const router = express.Router();

// Use multer to stream to disk temporarily to compute checksum safely for large files
const upload = multer({ dest: path.join(process.cwd(), 'tmp') });

// Helper to compute sha256 of a file
function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256')
    const rs = fs.createReadStream(filePath)
    rs.on('error', reject)
    rs.on('data', (chunk) => hash.update(chunk))
    rs.on('end', () => resolve(hash.digest('hex')))
  })
}

// idempotent, streamed upload handler
router.post('/upload', auth, upload.single('file'), async (req, res) => {
  const start = Date.now()
  if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' })
  const tmpPath = req.file.path
  const filename = req.file.originalname
  const userId = req.user?.id

  let uploadRecord
  try {
    const checksum = await sha256File(tmpPath)

    // check idempotency
    const existing = await Upload.findOne({ checksum, userId })
    const force = String(req.query.force || '') === 'true'
    if (existing && existing.status === 'completed' && !force) {
      // remove tmp file and return existing result when not forcing
      fs.unlink(tmpPath, ()=>{})
      return res.json({ success: true, message: 'File already processed', inserted: existing.rowCount, uploadId: existing._id })
    }

    // create new upload record for this run
    uploadRecord = new Upload({ userId, filename, checksum, status: 'processing' })
    await uploadRecord.save()

    // If forcing and there is a previous completed upload, delete its CostItems before reprocessing
    if (existing && existing.status === 'completed' && force) {
      try { await CostItem.deleteMany({ uploadId: existing._id, userId }) } catch (e) { console.error('Error deleting previous upload items', e) }
    }

    // parse the CSV in streaming fashion and insert in batches
    let buffer
    try {
      buffer = fs.readFileSync(tmpPath) // parseCsv expects a buffer
    } catch (e) {
      throw new Error('Failed to read uploaded file: ' + (e.message || e))
    }

    let records
    try {
      records = await parseAwsCostCsv(buffer)
    } catch (e) {
      throw new Error('CSV parse error: ' + (e.message || e))
    }

    if (!Array.isArray(records)) records = []

    // map to docs
    const docs = records.map(r => ({
      userId,
      uploadId: uploadRecord._id,
      invoiceId: r.invoiceId,
      usageStartDate: r.usageStartDate,
      usageEndDate: r.usageEndDate,
      service: r.service,
      usageType: r.usageType,
      region: r.region,
      resourceId: r.resourceId,
      cost: r.cost || 0,
      currency: r.currency || 'USD',
      tags: r.tags || {}
    }))

    // batch insert for performance
    const BATCH = 500
    let inserted = 0
    for (let i=0;i<docs.length;i+=BATCH) {
      const slice = docs.slice(i,i+BATCH)
      const resIns = await CostItem.insertMany(slice)
      inserted += resIns.length
    }

    uploadRecord.rowCount = inserted
    uploadRecord.durationMs = Date.now() - start
    uploadRecord.status = 'completed'
    await uploadRecord.save()

    // notify SSE clients about new upload
    try { broadcast({ type: 'upload_completed', uploadId: uploadRecord._id, userId, rowCount: inserted }) } catch(e){ console.error('SSE broadcast failed', e) }

    // remove tmp file
    fs.unlink(tmpPath, ()=>{})

    res.json({ success: true, message: 'File processed', inserted, uploadId: uploadRecord._id })
  } catch (err) {
    console.error('Upload processing error', err)
    if (uploadRecord) {
      uploadRecord.status = 'failed'
      uploadRecord.error = String(err.message || err)
      try { await uploadRecord.save() } catch(e){ console.error('Failed to save uploadRecord after error', e) }
    }
    try { fs.unlinkSync(tmpPath) } catch(e){}
    // Return more specific message when available to help debugging in dev
    res.status(500).json({ success: false, message: err && err.message ? String(err.message) : 'Failed to process file' })
  }
})

// list uploads for current user
router.get('/uploads', auth, async (req,res)=>{
  try {
    const userId = req.user?.id
    if (!userId) return res.status(401).json({ success:false, message: 'Auth required' })
    const items = await Upload.find({ userId }).sort({ createdAt:-1 }).limit(50)
    res.json({ success:true, items })
  } catch (err) {
    console.error('Error listing uploads', err)
    res.status(500).json({ success:false, message: err && err.message ? String(err.message) : 'Failed to list uploads' })
  }
})

// Authenticated summary endpoint - returns data used by the dashboard
router.get("/summary", auth, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Auth required' });

    const match = { userId: new mongoose.Types.ObjectId(userId) };

    // Monthly totals (YYYY-MM)
    const monthlyAgg = await CostItem.aggregate([
      { $match: match },
      {
        $project: {
          cost: 1,
          month: {
            $dateToString: { format: "%Y-%m", date: { $ifNull: ["$usageStartDate", "$createdAt"] } }
          }
        }
      },
      { $group: { _id: "$month", total: { $sum: "$cost" } } },
      { $sort: { _id: 1 } }
    ]);

    const monthly = monthlyAgg.map(m => ({ month: m._id, total: m.total }));

    // This month totals and services count
    const now = new Date();
    const thisMonthKey = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
    const thisMonthTotalAgg = await CostItem.aggregate([
      { $match: match },
      {
        $project: { cost: 1, month: { $dateToString: { format: "%Y-%m", date: { $ifNull: ["$usageStartDate", "$createdAt"] } } }, service: 1 }
      },
      { $match: { month: thisMonthKey } },
      { $group: { _id: null, total: { $sum: "$cost" }, services: { $addToSet: "$service" } } }
    ]);

    const thisMonth = {
      total: (thisMonthTotalAgg[0]?.total) || 0,
      services: (thisMonthTotalAgg[0]?.services?.length) || 0
    };

    // Top service by cost
    const topServiceAgg = await CostItem.aggregate([
      { $match: match },
      { $group: { _id: "$service", cost: { $sum: "$cost" } } },
      { $sort: { cost: -1 } },
      { $limit: 1 }
    ]);
    const topService = topServiceAgg[0] ? { service: topServiceAgg[0]._id, cost: topServiceAgg[0].cost } : null;

    // Top services (service + usageType)
    const topServicesAgg = await CostItem.aggregate([
      { $match: match },
      { $group: { _id: { service: "$service", usageType: "$usageType" }, total: { $sum: "$cost" } } },
      { $sort: { total: -1 } },
      { $limit: 10 }
    ]);
    const topServices = topServicesAgg.map(t => ({ service: t._id.service, usageType: t._id.usageType, total: t.total }));

    // recent uploads for this user
    let recentUploads = []
    try {
      recentUploads = await Upload.find({ userId }).sort({ createdAt: -1 }).limit(10).select('filename status createdAt rowCount')
    } catch (e) {
      console.error('Failed to fetch recent uploads', e)
    }

    // compute totals
    const totalCost = monthly.reduce((s,m)=>s+(m.total||0),0)
    const avgDaily = totalCost / 30

    // anomalies heuristic: failed uploads in last 30 days
    let anomalies = 0
    try {
      const since = new Date(); since.setDate(since.getDate() - 30)
      anomalies = await Upload.countDocuments({ userId, status: 'failed', createdAt: { $gte: since } })
    } catch (e) { console.error('Failed to compute anomalies', e) }

    // combined payload with realtime-friendly fields
    res.json({
      success: true,
      monthly,
      thisMonth,
      topService,
      topServices,
      totalCost,
      avgDaily,
      anomalies,
      recentUploads
    });
  } catch (error) {
    console.error("Error in /summary route:", error);
    res.status(500).json({ success: false, message: error && error.message ? String(error.message) : "Server Error" });
  }
});

// list recent line items (for dashboard detailed view)
router.get('/items', auth, async (req, res) => {
  try {
    const userId = req.user?.id
    if (!userId) return res.status(401).json({ success: false, message: 'Auth required' })
    const limit = Math.min(1000, parseInt(req.query.limit || '200', 10))
    const items = await CostItem.find({ userId }).sort({ createdAt: -1 }).limit(limit).lean()
    res.json({ success: true, items })
  } catch (err) {
    console.error('Error listing cost items', err)
    res.status(500).json({ success: false, message: err && err.message ? String(err.message) : 'Failed to list items' })
  }
})

export default router;
