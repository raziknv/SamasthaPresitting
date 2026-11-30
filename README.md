# സമസ്ത ഉലമ സമ്മേളനം — പ്രവാസി ഉസ്താദുമാർക്കുള്ള പ്രീ സിറ്റിംഗ്

Registration form + admin dashboard (with Excel export).
**Hosting:** GitHub Pages (free) · **Database:** Supabase (free tier is enough)

| Page | URL after deploy | Who uses it |
|---|---|---|
| `index.html` | `https://<username>.github.io/<repo>/` | Ustads fill the form |
| `admin.html` | `https://<username>.github.io/<repo>/admin.html` | Admins view, filter, delete and export to Excel |

---

## Step 1: Create the Supabase database (about 5 minutes)

1. Go to <https://supabase.com>, sign in, and click **New project**. Choose any name and a strong DB password. For the region, pick one close to your users (e.g. *Mumbai* or *Frankfurt*).
2. When the project is ready, open **SQL Editor → New query**.
3. Paste the full contents of `supabase/schema.sql` and click **Run**. You should see "Success".
4. **Create your admin login:**
   - Go to **Authentication → Users → Add user → Create new user**.
   - Enter your email and a password, and tick **Auto Confirm User**.
   - Back in **SQL Editor**, run (with your email):
     ```sql
     insert into public.sm_admin_users (email) values ('your-email@example.com');
     ```
   - Repeat for every admin.
5. *(Recommended)* Go to **Authentication → Sign In / Providers** and turn **off** "Allow new users to sign up". Only users you add by hand can then log in. Even if sign-ups stay on, a stranger who signs up still can't see any data, because only emails in `sm_admin_users` can.
6. Go to **Project Settings → API** and copy:
   - **Project URL** (e.g. `https://abcdxyz.supabase.co`)
   - **anon public** key

## Step 2: Put your keys in the code

Open `js/config.js` and paste both values:

```js
window.APP_CONFIG = {
  SUPABASE_URL: "https://abcdxyz.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOi....",
};
```

> The *anon* key is meant to be public. The database rules (Row Level Security) only let the public **add** a registration. Nobody can read, change or delete data except logged-in admins.
> **Never** put the `service_role` key in this project.

## Step 3: Publish on GitHub Pages

1. On <https://github.com>, create a **New repository** (e.g. `ulama-presitting`). It can be Public.
2. Click **Add file → Upload files** and drag in **everything inside this folder** (`index.html`, `admin.html`, `css/`, `js/`, `supabase/`, `tools/`, `README.md`), then click **Commit changes**.
3. Go to **Settings → Pages**. Under *Build and deployment*, set **Source: Deploy from a branch**, **Branch: `main` / `(root)`**, then **Save**.
4. After 1–2 minutes the form is live at `https://<username>.github.io/ulama-presitting/`.

Share that link on WhatsApp. Admins open `.../admin.html`.

---

## Admin dashboard

- Stats: total registrations, registrations today, how many have ICF membership, and how many countries
- A by-country bar chart. Click a country to filter by it.
- Filters for Country, Chapter, Region, Division, Unit, Position and ICF membership, plus a search box (name, membership no, WhatsApp, mekhala). The dropdowns cascade: picking a country narrows the region list, and so on.
- Click any column header to sort by it
- **Export to Excel** downloads **only the rows that match the current filters**, as an .xlsx file with 3 sheets:
  1. *Registrations*: every field, with Malayalam and English headers
  2. *Summary by Unit*: counts per Country → Chapter → Region → Division → Unit
  3. *By Country*: counts per country
- Delete a registration (asks you to confirm first)

## How the form handles the organisation levels

What the form asks depends on the answer to Q5 (ICF membership):

| | ICF member: ഉണ്ട് (Yes) | Not a member: ഇല്ല (No) |
|---|---|---|
| ICF membership number | ✔ asked | – |
| Country | ✔ asked | ✔ asked |
| Chapter (Saudi) | ✔ asked | – (filled in automatically from the region) |
| Region | ✔ asked | ✔ asked (Saudi: all regions, from every chapter) |
| Division | ✔ asked, if the region has divisions | – |
| Unit | ✔ asked | – |
| Position | ✔ asked | – |

The database enforces the same rule, so incomplete submissions are rejected.

## Participants correcting their own registration

At the top of the form there is a **✎ തിരുത്തുക · Edit** button. The participant enters:
- their **Samastha membership number**, and
- the **WhatsApp number** they registered with (Q3), or the "active" number if they gave one.

If both match, the form opens with their saved details. They correct what they need to and press **Save changes**.
- Phone numbers are matched on their **last 8 digits**, so `+91 98470 12345`, `919847012345` and `9847012345` all work.
- The public still can't list or read registrations. One person's details are only shown to someone who types in both of that person's numbers.
- The dashboard marks corrected entries with **✎ edited**, and the Excel export has a "Last edited by participant" column.

## Database update scripts

New setups only need `schema.sql`, which already contains everything below.
If you set up the database earlier, run each update you **haven't run yet**, in order, in the SQL Editor:

| Script | Adds |
|---|---|
| `update_001_non_member_fields.sql` | Non-members give only Country + Region |
| `update_002_active_whatsapp.sql` | Optional "active WhatsApp number" question |
| `update_003_participant_edit.sql` | Participants can edit their own registration |

Running a script twice does no harm.

- **Chapter** appears only when the chosen country has chapters (today, only Saudi: East / North / West).
- **Division** appears only when the chosen region has divisions (Bahrain, Kuwait, Malaysia, Maldives and the UK have none). If a region has some units with a division and some without, the dropdown adds a "No division" choice.
- Each Samastha membership number can be registered **only once**. A second attempt shows "already registered".
- The ICF membership number box appears only when the person answers "ഉണ്ട്" (Yes).

## Updating the unit list or adding the position list

Units and positions are plain data files in `js/`. To rebuild them from Excel:

```bash
pip install openpyxl
python3 tools/build_data.py units.xlsx                  # rebuilds js/hierarchy.js
python3 tools/build_data.py units.xlsx positions.xlsx   # also rebuilds js/positions.js
```

- **Units Excel columns:** `National | Chapter | Region | Division | Unit`. Leave Chapter or Division blank where they don't exist.
- **Positions Excel:** one position per row, in the first column.

Then upload the changed `js/hierarchy.js` and/or `js/positions.js` to GitHub (open the file → ✏️ edit, or upload it again).

**Positions behaviour:** while `js/positions.js` is empty (`[]`), the form shows a text box where the person types a position, or "ഇല്ല" if they have none. Once the list is filled in, it becomes a dropdown with "ഇല്ല" first and "മറ്റുള്ളവ · Other" (free text) last.

## Files

```
index.html            public registration form
admin.html            admin dashboard
css/style.css         shared styles
css/admin.css         dashboard styles
js/config.js          ← your Supabase URL + anon key
js/form.js            form logic (cascading dropdowns, validation, submit)
js/admin.js           dashboard logic (login, filters, export)
js/hierarchy.js       Country → Chapter → Region → Division → Unit (generated from your Excel)
js/positions.js       position list (empty until you provide it)
supabase/schema.sql   database table + security rules
tools/build_data.py   Excel → js data converter
```

## Troubleshooting

- **"Setup pending" banner:** `js/config.js` still contains the placeholder values.
- **Admin login says "not an admin":** the email hasn't been added to `sm_admin_users` (Step 1.4).
- **Changes don't show on the live site:** GitHub Pages can take 1–2 minutes to update. After that, hard-refresh the page (Ctrl+F5).
- **To see raw data:** Supabase Dashboard → **Table Editor → sm_registrations**. You can also download it as CSV from there.
