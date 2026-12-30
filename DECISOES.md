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
