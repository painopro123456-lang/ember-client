# Ember

Ember is a responsive Minecraft launcher front-end preview focused on discovering Modrinth projects. It starts as a browser app so the experience can be explored before a desktop launcher runtime is connected.

## Run it

Open `index.html` in a modern browser. The catalog needs an internet connection to query Modrinth's public API and load community project art. No API key is required for the public search endpoint.

## Included

- Home page with community modpacks and mod recommendations.
- Modrinth modpack and mod catalogs with search, loader filters, sort, detail views, project art, and pagination.
- A local library saved in browser storage.
- Responsive navigation and a persistent Minecraft profile / launch taskbar.
- A visible CurseForge placeholder for a later integration.

The Launch and profile controls currently explain that the desktop runtime is not connected. Saving a project keeps it in the browser library; it does not download or install Minecraft files.
