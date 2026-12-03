# Wonder Tea · Pedidos

Formulário público de pedidos (`pedidos.wondertea.com.br`) + painel de gestão para a produção.

- **Stack:** Next.js 15 (App Router) · Supabase (Postgres, Auth, Realtime) · Tailwind · Vercel
- **Preços e catálogo:** `src/lib/catalog.ts` · **cálculo (sempre no servidor):** `src/lib/pricing.ts` · **PIX copia e cola:** `src/lib/pix.ts`
- **Banco:** `supabase/migrations/`
- Variáveis de ambiente: veja `.env.example`

```bash
npm install
npm run dev
npm test
```

## Roadmap
1. ✅ Formulário em 3 passos (escolha → revisão → entrega) + confirmação com PIX
2. ✅ Painel (login, lista em tempo real, imprimir A4, marcar produzido, resumo de produção, funil)
3. ⏳ Catálogo editável (esgotado/preços) e avisos de status para a cliente

## Fotos
As fotos dos sabores ficam em `public/fotos/<id-do-sabor>.jpg` (hoje são recortes provisórios da cartela). Para trocar, substitua o arquivo mantendo o nome. Fotos de caixa: `BOX_PHOTOS` em `src/lib/catalog.ts`.
