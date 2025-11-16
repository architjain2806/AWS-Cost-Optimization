// -------------------------------
// index.js
// -------------------------------

// Load environment variables from .env
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan'; // optional - for logging requests
import { connectDB } from './db.js';
import scheduleNightly from './jobs/nightlyAggregate.js';
import { initSSE } from './sse.js';

// Import your route files
import authRoutes from './routes/auth.js';
import costRoutes from './routes/costs.js';

const app = express();

// -------------------------------
// Middleware
// -------------------------------
app.use(cors());                     // Enable CORS for frontend-backend communication
app.use(express.json());              // Parse JSON request bodies
app.use(morgan('dev'));               // Log requests to console (optional but useful)

// -------------------------------
// API Routes
// -------------------------------
app.use('/api/auth', authRoutes);
app.use('/api/costs', costRoutes);

// initialize SSE endpoint
initSSE(app);

// Default route to test server
app.get('/', (req, res) => {
  res.send('✅ AWS Cost Optimizer Server is running successfully!');
});

// -------------------------------
// Global error handling middleware
// -------------------------------
app.use((err, req, res, next) => {
  // Normalize error shape: allow throwing plain objects like next({status, message}) from middleware
  const status = (err && err.status) ? err.status : 500;
  const message = (err && err.message) ? err.message : 'Internal Server Error';
  // Log full stack when available, otherwise log the error object/value
  if (err && err.stack) {
    console.error('❌ Server Error:', err.stack);
  } else {
    console.error('❌ Server Error:', err);
  }
  res.status(status).json({ success: false, message });
});

// -------------------------------
// Start the Server
// -------------------------------
const PORT = process.env.PORT || 5001;

connectDB()
  .then(() => {
    // start scheduled background jobs
    scheduleNightly()

    app.listen(PORT, () =>
      console.log(`🚀 Server running on http://localhost:${PORT}`)
    );
  })
  .catch((err) => {
    console.error('❌ Failed to connect to database:', err.message);
    process.exit(1);
  });
