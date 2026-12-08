# Resumo do projeto — Drop Brechó

## O que é

Demo da área da cliente para vendas por Drop: a participante vê as peças, disputa na fila com o botão Quero e acompanha o andamento — no lugar da disputa por comentários no WhatsApp.

## Links

| Item | URL |
|------|-----|
| Site | https://drop-brecho.vercel.app |
| Código | https://github.com/deborasants/drop-brecho |

## Features

### Fluxo da cliente
- Página inicial com data do próximo Drop e link do grupo WhatsApp
- Entrada só com nome e WhatsApp (sem senha)
- Contagem regressiva de 5 minutos até o início
- Drop ao vivo com carrossel de peças
- Tela de encerramento ao final

### Peças
- 6 peças de exemplo com fotos, nome, preço, tamanho e medidas
- Galeria com mais de uma foto por peça
- Navegação entre peças (consultar anteriores)
- Contador “peça X de Y”
- Indicador “ao vivo” / “encerrada”

### Disputa
- 30 segundos de leitura com botão Quero bloqueado
- 30 segundos de disputa com Quero liberado
- Registro na fila ao clicar Quero
- Avanço automático para a próxima peça
- Encerramento automático quando acabam as peças

### Fila
- Lista de interessadas com posição e horário
- Destaque da 1ª posição
- Aviso da sua posição na fila
- Desistência com confirmação
- Histórico preservado quando alguém desiste (nome em cinza)

### Demo / teste
- Barra demo: liberar countdown, ir ao Drop, reset
- Sessão mantida ao atualizar a página
- Opção de esconder a barra com `?demo=0`

## Ainda não tem
- Área administrativa
- Fila multiplayer de verdade
- Integração WhatsApp para fechar vendas
- Palavra-chave no lugar do Quero
- Prioridade reduzida / lista negra
- Relatórios e histórico real de drops
