# PTIR Cocoon Record Management System (`COCOON-RMS`)

React + TypeScript + Supabase web application replacing the XAMPP/MySQL/PHP setup from the PTIR Cocoon Record System guides while preserving all core harvest tracking, grading, and reporting features alongside the `COCOON-RMS` dashboard layout.

## Setup with Supabase (No XAMPP Needed)

1. **Create a Supabase project** at https://supabase.com.
2. **Run the database schema**: Open **SQL Editor** in your Supabase Dashboard and execute [`supabase/schema.sql`](./supabase/schema.sql). This creates:
   - `cocoon_records` (with `batch_no`, `farmer_name`, `cocoon_type`, `strain`, `grade`, `weight`, `moisture`, `shell_ratio`, `record_date`, `notes`, `created_at`)
   - `cocoon_type_settings` (classification thresholds & target shell ratios)
   - Row Level Security (RLS) policies + Realtime publication + sample PTIR seed batches
3. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
   Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from **Project Settings -> API**.
4. **Install & Run**:
   ```bash
   npm install
   npm run dev
   ```

> If `.env` is not configured yet, the app automatically runs in **Local Demo Mode** using `localStorage` so you can preview and test every screen immediately.
