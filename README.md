# 🐾 Barcelona Gat i Gos
 
A web app for a cat welfare association in Barcelona. Volunteers use it to organise the daily care of street cat colonies: who covers each shift, which cats need treatment, what supplies are running low and what happened during each visit.
 
🌐 **Live app:** https://barcelonagatigos.lovable.app *(access restricted to the association's volunteers)*
 
<!-- Add 2–3 screenshots here, e.g. the "Today" screen, the shift calendar and a cat record -->
 
---
 
## 💡 Why I built it
 
I volunteer at the association. Shifts, replacements, incidents and stock used to be coordinated through a WhatsApp group, which made it hard to know who was covering each day, which cats were under treatment or when food needed restocking. I designed this app to replace that, and it is now used by the volunteers in their day-to-day work.
 
## ✨ Features
 
- **Today view** – the volunteer on shift sees their tasks, treatments due, alerts and handover notes from the previous visit
- **Shifts & calendar** – fixed weekly shifts per colony, replacement requests and cover, with full history
- **Cat records** – each cat's profile, notes, ear mark, treatments and TNR (CER) campaigns; deceased register
- **Incidents** – reporting with photos (private storage, signed URLs) and urgent flags
- **Supplies** – stock per colony with minimum thresholds, low-stock alerts and "ordered / on the way" status
- **Team & admin** – volunteers, coordinators and admins with different permissions; volunteers can be registered before they have an account
- **Reports** – exportable reports for the association
- **Notifications**, WhatsApp shortcuts, **offline support (PWA)** and a Spanish/English interface
## 🔐 Roles & data access
 
| Role | Can do |
|------|--------|
| Volunteer | See and work on the colonies they belong to, their shifts, cats and incidents |
| Coordinator | Manage volunteers, colonies, incidents and inventory (cannot assign admin or coordinator roles) |
| Admin | Full access |
 
Colony data is isolated with **PostgreSQL Row Level Security**: every colony-owned table carries a `colony_id`, and access is checked in the database (`is_member`, `has_role`, `is_manager`), not only in the UI. Sensitive operations (covering a shift, requesting a replacement, managing users) go through database functions or server functions that validate permissions.
 
## 🛠️ Tech stack
 
- **Frontend:** React, TypeScript, TanStack Start / Router / Query, Tailwind CSS, shadcn/ui
- **Backend:** Supabase – PostgreSQL, Auth, Storage, Row Level Security, database functions
- **Database migrations:** Drizzle (`drizzle/migrations`)
- **Other:** PWA with offline cache, Vitest
## 🤖 How it was built
 
This project was built with **[Lovable](https://lovable.dev)** (AI-assisted development), which is why most commits are authored by the Lovable bot. My role was product owner and developer: I identified the need as a volunteer, defined the features, roles and data model, reviewed the access rules, tested each change with the team and iterated until the app was in daily use.
 
## 🔜 Roadmap
 
- [ ] Translate the remaining screens to English
- [ ] Replace the Supabase backend with my own **Java / Spring Boot REST API**
- [ ] More automated tests and a CI pipeline with GitHub Actions
## 🚀 Running locally
 
```bash
git clone https://github.com/Selihelv/barcelonagatigos.git
cd barcelonagatigos
bun install
bun run dev
```
 
You will need your own Supabase project. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in a `.env` file and apply the migrations in `drizzle/migrations`.
 
---
 
👤 **Selim Helvacı** · [LinkedIn](https://www.linkedin.com/in/hlvcselim/) · [GitHub](https://github.com/Selihelv)
 
