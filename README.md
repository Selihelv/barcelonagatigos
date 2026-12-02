# 🐾 Barcelona Gat i Gos
 
A web app for a cat welfare association in Barcelona. Volunteers use it to organise the daily care of street cat colonies: who covers each shift, which cats need treatment, what supplies are running low and what happened during each visit.
 
🌐 **Live app:** https://barcelonagatigos.lovable.app *(access restricted to the association's volunteers)*
 
<!-- Add 2–3 screenshots here, e.g. the "Today" screen, the shift calendar and a cat record -->

## 📱 Screenshots

<table>
  <tr>
    <td align="center"><b>Login</b></td>
    <td align="center"><b>Today</b></td>
    <td align="center"><b>Today – Tasks</b></td>
  </tr>
  <tr>
    <td><img width="230" alt="Login screen" src="https://github.com/user-attachments/assets/ddfa13b2-38bf-4e58-b40f-0a6fbc5157a1" /></td>
    <td><img width="230" alt="Today view for the volunteer on shift" src="https://github.com/user-attachments/assets/c036ed26-0c46-460d-86d1-428ebf180afa" /></td>
    <td><img width="230" alt="Daily tasks for the shift" src="https://github.com/user-attachments/assets/417f4ff8-1db4-4f4a-be3c-bcfb5b4e9ff9" /></td>
  </tr>
  <tr>
    <td align="center"><b>Cat profiles</b></td>
    <td align="center"><b>Shifts</b></td>
    <td align="center"><b>Incidents</b></td>
  </tr>
  <tr>
    <td><img width="230" alt="Cat profiles of the colony" src="https://github.com/user-attachments/assets/cf512edb-8776-4a68-9305-285d6452ddee" /></td>
    <td><img width="230" alt="Shift schedule and replacements" src="https://github.com/user-attachments/assets/ae904f8d-6ab6-4407-bc2d-8e9a0c61d86d" /></td>
    <td><img width="230" alt="Incident reporting" src="https://github.com/user-attachments/assets/95d39c63-ac8a-4baf-84c8-ecdc048aebb8" /></td>
  </tr>
</table>

 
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
 
