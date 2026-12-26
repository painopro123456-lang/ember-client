# Ember

Ember is a responsive Minecraft launcher front-end preview focused on discovering Modrinth projects. Its refreshed dashboard keeps modpacks, mods, saved projects, and profile controls together while the desktop launcher runtime is being built.

## Run it

Open `index.html` in a modern browser. The catalog needs an internet connection to query Modrinth's public API and load community project art. No API key is required for the public search endpoint.

## Included

- Launcher-style overview with quick links to community modpacks, mods, and the saved library.
- Modrinth modpack and mod catalogs with search, loader filters, sort, detail views, project art, and pagination.
- A local library and profile preferences saved in browser storage.
- A responsive navigation rail and persistent Minecraft taskbar with version and loader selectors.
- A visible CurseForge placeholder for a later integration.

The Launch and profile controls currently explain that the desktop runtime is not connected. Saving a project keeps it in the browser library; it does not download or install Minecraft files.
