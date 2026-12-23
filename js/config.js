/* Nightfold Vigil — cloud configuration.
   Both values below are public by design: the publishable key is meant to ship
   inside the client, and every table is guarded by row-level security so a key
   alone grants nothing. Never put a service_role key in this file.

   Leave them empty and the game simply runs without accounts, saving to this
   browser only — which is what happens on the claude.ai artifact, where the
   page is not allowed to call other hosts. */

const SUPABASE_URL = '';
const SUPABASE_ANON_KEY = '';
