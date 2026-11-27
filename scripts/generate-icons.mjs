// Gera os ícones do app (PNG) a partir da logo oficial (a mesma da página de pré-venda).
// Fonte: assets/brand/northline-icon-512.png. Uso: node scripts/generate-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

const SRC = `data:image/png;base64,${readFileSync('assets/brand/northline-icon-512.png').toString('base64')}`;
// cor do fundo da logo, usada para preencher os cantos transparentes onde o ícone precisa ser opaco
const BG = '#070C16';

const render = (svg, size, out) => {
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();
  writeFileSync(out, png);
  console.log('ok', out, size);
};

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 512 512">${body}</svg>`;
const img = (extra = '') => `<image href="${SRC}" xlink:href="${SRC}" x="0" y="0" width="512" height="512" ${extra}/>`;

// ícone quadrado e opaco (as lojas aplicam a máscara de cantos)
render(svg(`<rect width="512" height="512" fill="${BG}"/>${img()}`), 1024, 'assets/images/icon.png');
// tela de abertura e favicon: a logo com os cantos arredondados originais
render(svg(img()), 512, 'assets/images/splash-icon.png');
render(svg(img()), 196, 'assets/images/favicon.png');
// logo usada dentro do app (cabeçalho, barra lateral, boas-vindas)
render(svg(img()), 256, 'assets/brand/logo-mark.png');
// Android adaptativo: o "N" ocupa ~50% do centro, dentro da área segura de 66%
render(svg(`<rect width="512" height="512" fill="${BG}"/>${img()}`), 1024, 'assets/images/android-icon-foreground.png');
render(svg(`<rect width="512" height="512" fill="${BG}"/>`), 1024, 'assets/images/android-icon-background.png');
// monocromático (ícones temáticos do Android 13+): só o desenho claro do "N", em branco
render(
  svg(`<defs><filter id="m" color-interpolation-filters="sRGB">
    <feColorMatrix in="SourceGraphic" type="luminanceToAlpha" result="lum"/>
    <feComponentTransfer in="lum" result="mask"><feFuncA type="linear" slope="2.2" intercept="-0.45"/></feComponentTransfer>
    <feFlood flood-color="#FFFFFF" result="white"/><feComposite in="white" in2="mask" operator="in"/>
  </filter></defs>${img('filter="url(#m)"')}`),
  1024,
  'assets/images/android-icon-monochrome.png',
);
