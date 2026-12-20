# Site FHS — Força e Honra School

Landing page de vendas (HTML/CSS/JS puro) com animação de câmera ligada ao scroll.

## Estrutura
- `index.html`, `styles.css`, `app.js` — site
- `Camera_orbits/` — 149 frames originais (desktop, 1280x720)
- `Camera_orbits_mobile/` — 75 frames leves em WebP (celular)
- `marca/` — logos (adicionar: FHS_Marca_branco_1.png e FHS_Marca_branco_2.png)
- `serve.ps1` — servidor local para testes no Windows (`./serve.ps1`, abre em http://localhost:8080)
- `.htaccess` — compressão, cache e segurança na Hostinger
- `otimizar_frames.py` — regenera `Camera_orbits_mobile/` a partir de `Camera_orbits/`

## Publicar na Hostinger
1. hPanel > Arquivos > Gerenciador de Arquivos > public_html.
2. Envie: index.html, styles.css, app.js, .htaccess e as pastas marca/ e Camera_orbits/.
3. Envie também a pasta Camera_orbits_mobile/ (já vem pronta neste zip, 75 frames leves para celular).
   O script otimizar_frames.py só é necessário se você trocar os frames no futuro.
4. Não envie serve.ps1 (é só para testes locais).
5. hPanel > Segurança > SSL: ative e depois descomente o redirecionamento HTTPS no .htaccess.

## Antes de publicar (preencher)
- app.js: CHECKOUT_URL = link do checkout (botão "Quero ser promovido agora" da seção Investimento).
- index.html: links reais de Facebook, YouTube, Instagram, Privacidade e Termos (hoje são avisos de exemplo).
- index.html: após definir o domínio, adicione <meta property="og:url"> e <meta property="og:image"> (URL completa, imagem 1200x630).
- Se alterar styles.css ou app.js depois de publicar, o cache é de 1 semana: use ./styles.css?v=2 no HTML.
