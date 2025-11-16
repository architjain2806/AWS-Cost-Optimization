import mongoose from 'mongoose';

const uploadSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  filename: String,
  checksum: { type: String, index: true },
  status: { type: String, enum: ['processing','completed','failed'], default: 'processing' },
  rowCount: { type: Number, default: 0 },
  durationMs: Number,
  error: String
}, { timestamps: true });

export default mongoose.model('Upload', uploadSchema);
