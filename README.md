# Yupoo Cart

Extensão para Chrome que adiciona um carrinho aos catálogos da Yupoo. Você salva os itens enquanto navega, define tamanho, quantidade e personalização, e exporta uma foto com legenda de cada item para enviar ao fornecedor.

## Funcionalidades

- Botão de salvar nas miniaturas e na página de cada álbum
- Carrinho agrupado por fornecedor, com listas que podem ser recolhidas
- Tamanhos P, M, G, GG, 2XL, 3XL e 4XL
- Quantidade, personalização com nome e número, e duplicação de itens
- Exportação das fotos com legenda em inglês e de um resumo do pedido

Os dados ficam salvos apenas no seu navegador.

## Instalação

1. Baixe o projeto em **Code > Download ZIP** e extraia em uma pasta permanente.
2. No Chrome, acesse `chrome://extensions`.
3. Ative o **Modo do desenvolvedor**.
4. Clique em **Carregar sem compactação** e selecione a pasta que contém o arquivo `manifest.json`.

Para atualizar, substitua os arquivos da pasta e clique no botão de recarregar da extensão.

## Como usar

1. Abra o catálogo de um fornecedor (`https://fornecedor.x.yupoo.com`).
2. Clique no ícone de salvar nos itens desejados. Um novo clique remove o item.
3. Abra o carrinho pelo botão no canto superior direito.
4. Escolha o tamanho e a quantidade de cada item. Se quiser, marque **Personalizada** e preencha nome e número.
5. Para pedir o mesmo modelo com outra configuração, use o botão de duplicar.
6. Clique em **Exportar carrinho**. Todo item precisa ter um tamanho.

Os arquivos são salvos em `Downloads/order_AAAA-MM-DD_HH-MM-SS/`, com uma foto por item do carrinho e um arquivo `resumo.txt`. Anexe as fotos na conversa com o fornecedor.

## Aviso

Projeto independente, sem vínculo com a Yupoo.

## Licença

Distribuído sob a [licença MIT](LICENSE).
