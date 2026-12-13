# Nilavu Homestay Booking Manager

A mobile-friendly two-page booking and revenue manager based on the calendar-first layout of the supplied Gym Attendance app.

## Features
- Supabase email/password login
- Ground Floor and First Floor calendars
- Long-press a date to add a booking
- Set number of occupied days; occupied dates are red
- Tap a red date to edit its booking
- Overlap prevention within each property
- Revenue totals, booking count, month/date/property filters
- CSV export

## Setup
1. Create a Supabase project.
2. In Supabase SQL Editor, run `supabase-schema.sql`.
3. In Supabase Authentication > Users, create your single login user. Disable public sign-ups in Authentication settings.
4. In Project Settings > API, copy the Project URL and anon/publishable key.
5. Put those values in `config.js`. Never put a service_role/secret key in frontend code.
6. Deploy this folder to Netlify (drag-and-drop the folder contents, or connect a GitHub repository).
7. Add your Netlify domain to Supabase Authentication > URL Configuration > Site URL and Redirect URLs.

## Important notes
- A stay starting on the selected date and lasting N days marks that date plus the next N-1 dates as occupied. The day after that is free.
- Amount is currently the total booking amount. This starter does not yet track advance/part-payments or balance due.
- Supabase RLS allows authenticated users. Since this is intended for one owner login, disable sign-ups and do not create other users.
- This starter checks overlapping dates in the app before saving. For simultaneous multi-device booking safety, add a PostgreSQL exclusion/booking RPC constraint before relying on concurrent edits.
