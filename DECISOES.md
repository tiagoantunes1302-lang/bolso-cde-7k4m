# Decisões

- **Publicação.** A fila do GitHub Actions travou sem dar máquina a nenhuma tarefa, então o app também se publica pelo Cloudflare, ligado ao mesmo repositório (`wrangler.jsonc`). São só arquivos parados: não há função nem servidor.
- **Sem busca automática.** Pedido seu. Colar um link guarda o link, tira o nome do produto dele e abre a anotação para loja e preço. Saíram também: fila de pesquisa, "Atualizar preços" e "Preço do site".
- **Lojas do OpenStreetMap.** O Compras Paraguai respondeu com desafio anti-robô até no `robots.txt`. Não insisti. A Overpass API e a Geofabrik não responderam a partir deste ambiente; usei o extrato do Paraguai do OpenStreetMap França, que tem os mesmos dados.
- **Só o município de Ciudad del Este**, pelo limite oficial. Foz, Presidente Franco e Hernandarias ficaram fora.
- **Fora da lista:** serviços como oficina, salão, lavanderia, casa de câmbio e lotérica. Farmácias entraram.
- **Categoria:** vem da etiqueta do mapa. Se ela é genérica, só uma palavra explícita no nome decide; senão é "Outras lojas".
- **Data do registro em cada loja**, com aviso quando tem três anos ou mais. Metade da base é de 2016 e 2017.
- **Mesma loja como ponto e como prédio** (nome igual a menos de 80 m) vira uma só.
- **Cotação:** dólar do Banco Central (PTAX venda) e guarani da open.er-api.com, no dia da coleta. É editável, porque a loja usa a dela.
- **"Quero passar" pelo nome** só sugere loja de nome igual ou que começa igual, e sempre pede sua escolha.
- **Loja que some da base** fica no app se você anotou algo nela.
- **Importar backup** soma ao que existe; itens iguais são trocados pelos do arquivo.
- **Anotar de novo** o mesmo produto, loja e variação atualiza o preço e guarda o antigo no histórico.
- **Distância em linha reta.** Sem posição, a ordem é pelo centro do mapa, e o app diz isso.
- **Visual de rua comercial.** Cada loja é uma fachada com toldo listrado, e a cor do toldo diz o tipo: a mesma no pino, na lista e no filtro. Azul é ação, amarelo é só preço.
- **Shoppings e galerias ficam fora dos grupos numerados**, com nome no mapa, porque servem de referência para se achar.
- **Nomes do mapa em Archivo**, a mesma fonte do app, desenhados no próprio aparelho.
- **"Não aparecer em buscadores":** a página leva `noindex`. O `robots.txt` vai junto, mas em `/nome-do-repositorio/` os buscadores não o leem; quem vale é o `noindex`.

## Vinte melhorias (30/12/2026)

1. Conversor de dólar, real e guarani. 2. Preço com a taxa do cartão, que você informa. 3. Preço no Brasil e quanto economiza. 4. "Quero pagar até". 5. Imposto estimado. 6. Cota para várias pessoas. 7. Quanto vou levar e quanto sobra. 8. Quanto paguei e quanto já gastei. 9. Melhor caminho entre as lojas. 10. Onde parei. 11. Aviso de "Fecha em 40 min". 12. Vistas há pouco. 13. Favoritas. 14. Lembrete de cópia de segurança. 15. Ordem dos produtos. 16. Mandar a lista. 17. Mandar a loja. 18. Tudo numa loja só. 19. O que conferir antes de sair e de pagar. 20. Frases em espanhol.

- **Imposto:** metade do que passa da cota. Como a cota é de cada pessoa e um item não se divide, o que um item sozinho passa sempre conta. É estimativa, e o app diz isso.
- **Taxa do cartão** começa vazia: o app não chuta IOF nem taxa de banco.
- **Melhor caminho** é em linha reta, sem ruas.
- **"Onde parei"** é guardado como um lugar meu, então aparece no mapa e entra no backup, mas não é oferecido para anotar preço.
- **O que já estava salvo não muda:** tudo entrou como campo opcional.

## Preços dos prints (30/12/2026)

- 12 perfumes e 66 preços copiados à mão de prints do Compras Paraguai, sem acessar o site. Ficam em `src/lib/pacote.ts` e entram uma vez em cada celular. Não passam por cima do que já foi anotado, e o que for apagado não volta.
- Lojas que o OpenStreetMap não tem ganharam o endereço do próprio site. O ponto no mapa é o do prédio. Sem endereço seguro, a loja fica sem ponto.
- Cada perfume tem foto, a pedido (a regra antiga era não baixar fotos): 8 do site da Star Company e 4 recortadas dos prints. Ficam em `src/perfumes/`. Nos outros produtos aparece a foto tirada ao anotar o preço.
- No empate de preço, vale a loja com mais produtos da lista.
- Print de 31/12: Aurora Scents Atmosphere, 3 preços. Cada print novo vira uma leva em `LEVAS`, que entra também em quem já recebeu as anteriores.
- Print de 31/12 às 16:49: Bidaya Vanilla Porn, 1 preço, na leva seguinte.
- Prints de 31/12 às 18:08: Mahd Al Dhahab EDP 100 ml (4 preços) e Extrait 60 ml (1 preço), como produtos separados.
- Faris Al Arab: preços lidos nos sites da Prime, da Star e da Atacado Connect em 31/12 (`origem: 'site-da-loja'`).

## Inspirado em (31/12/2026)

- `src/lib/inspiracao.ts` liga cada perfume ao original, com o grau de certeza: "Inspirado em", "Talvez inspirado em" (pouca evidência) e "Lembra" (não é cópia conhecida). Vem de avaliações e lojas, não das marcas.
- O original aparece ao lado dos inspirados nele, na página do perfume e em Produtos, "Inspirados em". O app aponta a loja onde dá para sentir pelo menos dois juntos.
- Mapa e listas de lojas: a loja com preço meu mostra a foto do produto da etiqueta; as outras seguem com a fachadinha. A borda do pino mantém a cor do tipo da loja.
- Lojas minhas que ficariam uma por cima da outra viram um cartão só (`src/lib/juntar.ts`), com foto e preço do mais barato e a faixa “N lojas”. O toque lista cada loja com seus produtos. Espalhar os pinos com linhas foi testado e ficou confuso.
- Filtro “Mais barato”: só as lojas com o menor preço de cada produto que falta comprar. No empate, valem todas.
- Produtos tem filtro por loja, com Star Company e Amadeus na frente. O preço mostrado é o da loja escolhida, com aviso se há mais barato em outra.
- Amadeus: entra sem preços, porque o site bloqueia leitura automática. O Rayhaan Elixir aparece como “tem no site, falta ver o preço”.
- “Mais barato” abre por produto: cada um com a loja mais barata, endereço e preço. No empate, vem primeiro a loja que resolve mais produtos. “Por loja” mostra o contrário.
