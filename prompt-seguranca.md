Faça uma revisão de segurança completa deste projeto e corrija o que encontrar, para deixá-lo o mais seguro possível e evitar problemas futuros. Responda e escreva os textos do site em português do Brasil.

Antes de mudar qualquer coisa, leia o projeto e me diga em poucas linhas:
- como ele é montado (framework, onde é publicado, se tem servidor ou funções);
- que dados das pessoas ele recebe (arquivos, textos, contas) e para onde eles vão;
- a lista de riscos que você encontrou, do mais grave para o menos grave.

Depois corrija, seguindo estas regras:

1. Arquivos das pessoas
   - Se o processamento pode acontecer no navegador, mantenha no navegador: o arquivo não sai do computador.
   - Se algum arquivo precisar ir para um servidor ou armazenamento, ele sai cifrado do navegador (AES-GCM 256 com Web Crypto). A chave nasce no navegador e vai só depois do "#" do link, que nunca chega ao servidor. O servidor guarda apenas bytes cifrados.
   - O armazenamento é privado (nunca público), cada arquivo se apaga sozinho num prazo curto, e o servidor recusa entregar depois do prazo.
   - Ao ler um arquivo enviado, confira o tipo pelos primeiros bytes (não pela extensão), limite o tamanho e o número de páginas ou pixels, e use tempo-limite. Em PDF com pdf.js: isEvalSupported: false, enableXfa: false, sem buscar nada fora do arquivo, e trate PDF com senha ou danificado com mensagem clara.

2. Envios para o servidor (qualquer rota que receba dados)
   - Aceite só a origem do próprio site (cabeçalho Origin) e só o formato esperado.
   - Leia o corpo com limite de tamanho, sem confiar no content-length.
   - Checagem criptografada de cada envio:
     a. o navegador pede um desafio que o servidor assina com HMAC-SHA256 usando um segredo guardado como variável de ambiente secreta (gere um valor aleatório de 32 bytes; nunca no código). O desafio vale poucos minutos e fica preso à conexão de quem pediu;
     b. o navegador manda o SHA-256 do corpo, e o servidor recalcula e recusa se não bater;
     c. o navegador resolve uma prova de trabalho ligada ao desafio e ao resumo, rápida para uma pessoa (menos de 1 segundo) e cara para robôs;
     d. cada desafio vale um envio só (marca de uso que não pode ser sobrescrita).
   - Compare assinaturas com comparação de tempo constante (timingSafeEqual).
   - Limite de pedidos por endereço de rede.
   - Códigos e identificadores aleatórios com pelo menos 128 bits.
   - Erros internos nunca aparecem para quem usa o site: devolva uma mensagem simples e registre só o tipo do erro.

3. Cabeçalhos de segurança no site inteiro
   - Content-Security-Policy restrita: só código do próprio site, sem scripts inline, frame-ancestors 'none', object-src 'none', base-uri 'self', form-action 'self'. Só abra exceções que o site realmente usa (por exemplo, 'wasm-unsafe-eval' para pdf.js, blob: para workers) e explique cada uma.
   - X-Content-Type-Options nosniff, Referrer-Policy no-referrer, Permissions-Policy fechando câmera, microfone, localização e pagamento, Cross-Origin-Opener-Policy same-origin, Strict-Transport-Security.
   - Nas rotas que entregam arquivos: Content-Security-Policy "default-src 'none'; sandbox", Content-Disposition attachment, Cross-Origin-Resource-Policy same-origin, X-Robots-Tag noindex, cache no-store.

4. Código da página
   - Nada de innerHTML, insertAdjacentHTML, eval ou new Function com dados vindos de fora; use textContent.
   - Valide todo parâmetro que vem do endereço da página antes de usar.

5. Segredos e dependências
   - Confirme que nenhum segredo ou token aparece no código publicado (procure no resultado da build).
   - Arquivos .env fora do repositório e fora do envio para a hospedagem.
   - Rode npm audit e corrija as falhas sem quebrar nada (se precisar, use "overrides" para forçar a versão corrigida de uma dependência indireta).

6. Textos de privacidade
   - Ajuste qualquer frase do site que prometa algo que deixou de ser verdade (por exemplo, "nada sai do seu computador"), sem exagerar nem esconder.

Como testar antes de me mostrar:
- Rode o site localmente com as funções e com os mesmos cabeçalhos da produção.
- Tente burlar cada trava (sem desafio, desafio forjado, resumo errado, prova errada, arquivo trocado no caminho, envio repetido, pedido vindo de outro site, arquivo grande demais, formato errado) e confirme que todas são recusadas e que o caminho normal funciona.
- Passe pelas páginas principais e confirme que a política de segurança não bloqueou nada (escute o evento securitypolicyviolation e olhe o console).
- Rode os testes que o projeto já tiver.

Regras de trabalho:
- Não publique em produção sem me perguntar. Mostre o que mudou, o que testou e o que ficou sem verificar, e pergunte "Posso publicar?".
- Se precisar criar algo na minha conta (armazenamento, variável de ambiente, banco), diga o que vai criar antes.
- Não mude a aparência nem o funcionamento do site além do necessário para a segurança.

---

Para o PDFall (pdfall.dayall.com.br), uma ferramenta grátis de PDF, acrescente:
- Todo PDF deve ser lido e processado no navegador. Se hoje algum PDF vai para um servidor, me avise antes de mudar e proponha manter no navegador.
- Proteja a leitura de PDFs maliciosos: limite de tamanho do arquivo, de número de páginas e de memória; tempo-limite por operação; pdf.js com isEvalSupported: false e enableXfa: false; sem abrir links, sem rodar JavaScript do PDF e sem buscar recursos externos.
- Arquivos gerados para download (juntar, dividir, comprimir etc.) saem de um Blob local com nome de arquivo limpo (sem caracteres de controle, sem caminho), e as URLs blob: são liberadas depois do uso.
- Se o PDFall tiver qualquer envio para servidor (compartilhar, converter, OCR), aplique as regras 1 e 2 inteiras: cifra no navegador, armazenamento privado com prazo curto e checagem criptografada de cada envio.
- Teste com: PDF com senha, PDF danificado, PDF enorme, PDF com muitas páginas, PDF com JavaScript e formulário, e um arquivo que não é PDF com extensão .pdf.
