# Bolso CDE

App para achar lojas e comparar preços em Ciudad del Este sem internet. Lojas e mapa: © colaboradores do OpenStreetMap (ODbL).

Cada envio para `main` constrói e publica no Cloudflare, quando o repositório está conectado lá. O GitHub Pages (`publicar.yml`) faz o mesmo, em outro endereço.

## Atualizar as lojas antes de viajar

Precisa do Node 22.18 ou mais novo.

```
npm install
npm run lojas:osm        # lojas do OpenStreetMap e cotação do dia
git add -A && git commit -m "Atualiza lojas" && git push
```

Depois abra o app com internet e toque em **Atualizar** quando aparecer "Versão nova pronta". O que você anotou não muda.

## Tentar o Compras Paraguai

```
npm run lojas:coletar
```

Leva uns 45 minutos: uma página a cada 10 segundos, como o `robots.txt` do site pede. Pode parar com Ctrl+C e rodar de novo, ele continua de onde parou. Se o site bloquear, o script para e avisa, e as lojas do app ficam como estavam. As lojas coletadas entram junto com as do OpenStreetMap. Confira o `RELATORIO-DADOS.md` antes de enviar: a leitura das páginas ainda não foi testada com páginas reais do site.

## Testes

```
npm test                 # unidades
npm run build && npm run e2e
E2E_URL=https://… npm run e2e   # no endereço publicado
```
