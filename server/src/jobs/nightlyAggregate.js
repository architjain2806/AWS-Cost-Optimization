import cron from 'node-cron';
import mongoose from 'mongoose';
import CostItem from '../models/CostItem.js';
import Aggregate from '../models/Aggregate.js';

// Simple nightly aggregation job (runs at 02:00 server time)
export default function scheduleNightly() {
  cron.schedule('0 2 * * *', async () => {
    console.log('Nightly aggregation started')
    try {
      // For every user compute last 30 days daily aggregate and monthly aggregate for current month
      const users = await CostItem.distinct('userId')
      for (const userId of users) {
        const match = { userId: mongoose.Types.ObjectId(userId) }

        // daily last 30 days
        const daily = await CostItem.aggregate([
          { $match: match },
          { $project: { cost: 1, day: { $dateToString: { format: '%Y-%m-%d', date: { $ifNull: ['$usageStartDate', '$createdAt'] } } } } },
          { $group: { _id: '$day', total: { $sum: '$cost' } } },
          { $sort: { _id: 1 } }
        ])
        await Aggregate.updateOne({ userId, type: 'daily', period: 'last-30-days' }, { $set: { payload: daily } }, { upsert: true })

        // monthly for last 12 months
        const monthly = await CostItem.aggregate([
          { $match: match },
          { $project: { cost: 1, month: { $dateToString: { format: '%Y-%m', date: { $ifNull: ['$usageStartDate', '$createdAt'] } } } } },
          { $group: { _id: '$month', total: { $sum: '$cost' } } },
          { $sort: { _id: 1 } }
        ])
        await Aggregate.updateOne({ userId, type: 'monthly', period: 'last-12-months' }, { $set: { payload: monthly } }, { upsert: true })

        // top services
        const topServices = await CostItem.aggregate([
          { $match: match },
          { $group: { _id: { service: '$service', usageType: '$usageType' }, total: { $sum: '$cost' } } },
          { $sort: { total: -1 } },
          { $limit: 10 }
        ])
        await Aggregate.updateOne({ userId, type: 'top-services', period: 'last-12-months' }, { $set: { payload: topServices } }, { upsert: true })
      }

      console.log('Nightly aggregation completed')
    } catch (e) {
      console.error('Nightly aggregation failed', e)
    }
  })
}
