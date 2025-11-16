import mongoose from 'mongoose';

const aggregateSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  period: String, // e.g., '2025-11' or '2025-11-01'
  type: String, // 'monthly' | 'daily' | 'top-services' | 'heatmap'
  payload: mongoose.Schema.Types.Mixed
}, { timestamps: true });

aggregateSchema.index({ userId: 1, type: 1, period: 1 });

export default mongoose.model('Aggregate', aggregateSchema);
