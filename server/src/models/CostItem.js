import mongoose from 'mongoose';

const costItemSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    uploadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Upload', index: true },
    invoiceId: String,                  // from AWS CSV if present
    usageStartDate: Date,               // Parse from CSV
    usageEndDate: Date,                 // Parse from CSV
    service: { type: String, index: true },     // e.g., AmazonEC2
    usageType: { type: String, index: true },   // e.g., BoxUsage:t2.micro
    region: String,
    resourceId: String,
    cost: { type: Number, required: true },     // UnblendedCost/NetUnblendedCost
    currency: { type: String, default: 'USD' },
    tags: { type: Map, of: String }             // key:value for cost allocation tags
  },
  { timestamps: true }
);

// Compound indexes to speed up common queries and aggregations
costItemSchema.index({ userId: 1, usageStartDate: 1 });
costItemSchema.index({ userId: 1, service: 1, usageStartDate: 1 });
costItemSchema.index({ service: 1, usageType: 1, cost: -1 });

// Text index for fast service/usageType search
costItemSchema.index({ service: 'text', usageType: 'text' });

export default mongoose.model('CostItem', costItemSchema);
