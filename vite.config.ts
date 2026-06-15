// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, nitro (build-only using cloudflare as a default target),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  // Deploy alvo: Vercel. (No Lovable o alvo é forçado pra Cloudflare; fora dele
  // este preset vale.) A auto-detecção do Vercel também cobriria isso no CI.
  // maxDuration: a geração do cronograma (IA pós-pagamento) precisa de até ~60s;
  // sem isso a função morre no default e trava o status em "processando".
  nitro: {
    preset: "vercel",
    // 'vercel' não é tipado pelo wrapper @lovable.dev, mas o Nitro repassa a
    // config — confirmado no build (gera maxDuration em .vc-config.json).
    // @ts-expect-error chave repassada ao Nitro, fora da tipagem do wrapper
    vercel: { functions: { maxDuration: 60 } },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
