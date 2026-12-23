# Backup and recovery

## The honest position

**Nothing is backed up automatically today.** The database runs on MongoDB Atlas's free **M0** tier, which does not include cloud backups; those need a paid cluster (M10 or higher). Until backups are scheduled as below, losing the cluster or running a mistaken reseed loses the data.

| | Automated? |
|---|---|
| Atlas keeps three copies of the database on separate servers (a replica set) | ✅ Yes, by Atlas. This protects against a server failing, **not** against deleted or overwritten data |
| Daily backup | ❌ No. Plan below |
| Weekly full backup | ❌ No. Plan below |
| Restore | ❌ Manual. Steps below |
| Audit trail | ✅ Yes. Every change is logged, and the log is included in any backup |

> `npm run seed` is **not** a backup. It deletes the data and loads demo data in its place, which is why it refuses to touch Atlas without `--force`.

## Backup plan

A backup is a `mongodump` of the `hms` database: a full copy of every collection, compressed into one file.

**What you need:** the free [MongoDB Database Tools](https://www.mongodb.com/try/download/database-tools) installed (they provide `mongodump` and `mongorestore`), and the backup computer's IP address added in **Atlas → Network Access**.

### Take one backup

```bash
mongodump --uri="mongodb+srv://USERNAME:PASSWORD@cluster0.xxxxx.mongodb.net/hms" \
  --archive="hms-$(date +%F).gz" --gzip
```

On Windows PowerShell, name the file with `hms-$(Get-Date -Format yyyy-MM-dd).gz`.

### Schedule

| When | Keep | Purpose |
|---|---|---|
| Every day at 02:00 | Last 7 | Recover from a mistake made today or this week |
| Every Sunday | Last 4 | Go back up to a month |
| Before every deploy or reseed | Until the next one | Undo a bad release |

Every dump is a full copy, so the "weekly full backup" in the specification is simply the Sunday dump kept for longer.

**Scheduling options**, none of which are set up in this project:

- **Windows Task Scheduler** or **cron** on a machine that is always on, running the command above.
- **A GitHub Actions scheduled workflow** that runs `mongodump` and uploads the file as an artifact. The connection string is stored as a repository secret.
- **A paid Atlas cluster (M10+)**, which turns on automatic snapshots and point-in-time restore with no scripts.

Store copies somewhere other than Atlas (a different cloud drive or account), so one problem cannot take out both the data and its backups.

## Restore

**1. Restore into a separate database first**, so you can check it before touching the live data:

```bash
mongorestore --uri="mongodb+srv://USERNAME:PASSWORD@cluster0.xxxxx.mongodb.net" \
  --archive="hms-2026-12-23.gz" --gzip \
  --nsFrom="hms.*" --nsTo="hms_restore.*"
```

**2. Check it.** Point a local copy of the server at `hms_restore` (change the database name in `MONGO_URI`), sign in, and look at patients, invoices and the audit log.

**3. Replace the live data:**

```bash
mongorestore --uri="mongodb+srv://USERNAME:PASSWORD@cluster0.xxxxx.mongodb.net" \
  --archive="hms-2026-12-23.gz" --gzip --nsInclude="hms.*" --drop
```

`--drop` replaces each collection with the backup's version. Anything entered after the backup was taken is lost.

**4. Restart the server on Render** (Manual Deploy → Restart), then sign in and check the dashboard and a few records.

## Recovery targets

| | With the plan above |
|---|---|
| Most data that can be lost | Up to one day (since the last daily backup) |
| Time to restore | About 30 minutes for this database size, most of it checking |

## Test the plan

A backup that has never been restored is not proven. Once a month, restore the latest backup into `hms_restore` and check it, as in steps 1 and 2.
