# store-sqlite

Keeps sessions in one SQLite file, behind the `Store` interface in `@atelier/runner`. It also has the lock that gives a data folder to one runner.

- **Saved means saved.** Every commit waits for the disk, because the runner acts on what it saved.
- **To change the tables,** add to the end of `MIGRATIONS`. Never edit one that is there: a database that has run it will not run it again.
- **Before an update** changes a database that is in use, it is copied to `atelier.db.before-update`. `restoreBackup` puts the copy back and sets the other aside as `.failed-update`. An older Atelier refuses a newer database and leaves it as it was.
- **The tests every store must pass** are in `@atelier/store-testing`. What is tested here is what only a file has.
