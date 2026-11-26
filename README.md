# AFORO (Next.js + Supabase)

Demo de reservas de un concierto ficticio con 60 asientos numerados. Es una copia en Next.js + Supabase
de la app original, que está en `../AFORO`.

## Puesta en marcha

1. Copia `.env.example` como `.env.local` y rellena la URL y la clave publishable de Supabase.
2. `npm.cmd install`
3. `npm.cmd run dev` y abre http://localhost:3000

## Comandos

- `npm.cmd run dev`: servidor local.
- `npm.cmd test`: pruebas con Vitest.
- `npm.cmd run typecheck`: comprobación de tipos.
- `npm.cmd run check`: lint, tipos, pruebas y compilación.

Qué se construye y en qué orden: [PLAN.md](PLAN.md). Reglas que se revisan en cada tarea:
[DIRECTRICES.md](DIRECTRICES.md).
