# Pedido à Meta: publicação automática para todos os clientes

Enquanto a Meta não aprova, o Galhos funciona com **"Postar em um toque"**: na hora marcada o site avisa,
o cliente toca em **Postar no Instagram** no celular, a legenda é copiada e a arte vai direto para o Instagram.
Depois da aprovação, os posts passam a sair sozinhos, para qualquer cliente, **sem custo por cliente**.

O site já tem tudo o que a Meta exige: a conexão com o Instagram, a página de **Privacidade** (`/privacidade`),
os **Termos** (`/termos`) e a **Exclusão de dados** (`/exclusao-de-dados`). Falta a parte que só você pode fazer.

Tempo total: umas 3 horas de trabalho seu, espalhadas em alguns dias, e depois a espera
(normalmente de alguns dias a algumas semanas).

---

## Etapa 1 — Criar o app na Meta (30 min)
Siga as etapas 1 a 4 de `docs/CONFIGURAR-INSTAGRAM.md` (app, chaves na Vercel e o relógio que publica).
Use o **Gmail novo do Galhos** para tudo que for da empresa.

## Etapa 2 — Portfólio empresarial e verificação da empresa (1 h + espera)
1. Entre em **business.facebook.com** → crie o **portfólio empresarial** "Galhos" (se ainda não tiver).
2. **Configurações → Central de segurança → Verificação da empresa → Iniciar**.
3. Tenha em mãos:
   - **CNPJ** e o nome da empresa exatamente como está na Receita;
   - um documento da empresa (cartão CNPJ ou contrato social) e uma conta de luz/telefone no nome da empresa,
     ou um e-mail/telefone do **domínio do site** para receber o código;
   - o **site** (o domínio do Galhos) com o mesmo nome da empresa visível.
4. No app (developers.facebook.com) → **App settings → Basic**: ligue o app a esse portfólio.

> Dica: se você ainda não tem CNPJ, um **MEI** resolve e sai no mesmo dia pelo gov.br.

## Etapa 3 — Deixar o app "apresentável" (20 min)
Em **App settings → Basic**:
- **Ícone**: a logo do Galhos (1024×1024; está em `public/logo-galhos.png`).
- **Categoria**: Business and pages (ou Utility & productivity).
- **E-mail de contato**: o Gmail do Galhos.
- **Privacy Policy URL**: `https://SEU-DOMINIO/privacidade`
- **Terms of Service URL**: `https://SEU-DOMINIO/termos`
- **User data deletion**: escolha **Data deletion callback URL** → `https://SEU-DOMINIO/api/instagram/exclusao`
  (se pedir instruções em vez de endereço: `https://SEU-DOMINIO/exclusao-de-dados`)

E na Vercel, confira estas variáveis (aparecem na Política de privacidade, que a Meta lê):
- `NEXT_PUBLIC_EMAIL_CONTATO` = o Gmail do Galhos
- `NEXT_PUBLIC_RAZAO_SOCIAL` = o nome da empresa como está no CNPJ
- `NEXT_PUBLIC_CNPJ` = o CNPJ

## Etapa 4 — Conta de teste para quem vai analisar (10 min)
A equipe da Meta precisa entrar no Galhos para ver funcionando:
1. No Galhos, crie uma conta **revisor@…** (pode ser um apelido do Gmail novo, ex.: `galhos.app+meta@gmail.com`).
2. Em **Administração**, deixe essa conta no plano **Empresa, ativo**, com créditos.
3. Anote o e-mail e a senha: vão no pedido.

## Etapa 5 — Gravar o vídeo (40 min)
Um vídeo por permissão é o ideal, mas **um único vídeo mostrando tudo** costuma ser aceito.
Grave a tela do computador (no Windows: **Win + Alt + R**; no Mac: **Cmd + Shift + 5**), de 1 a 3 minutos.
A Meta pede que dê para entender sem som: **coloque legendas em inglês** ou mude o idioma do navegador para inglês
e escreva o que está fazendo em letras grandes (dá para fazer no próprio editor do Galhos).

**Roteiro:**
1. *(legenda: "Galhos is a social media management tool for small businesses.")*
   Abra o Galhos já logado na conta de revisor, mostre a Central do gerente.
2. *(legenda: "The user connects their Instagram professional account.")*
   **Perfis e redes → Conectar Instagram** → mostre a tela de login do Instagram, as permissões pedidas e o **Permitir**.
3. *(legenda: "instagram_business_basic: we show the connected account name and profile.")*
   Volte ao Galhos e mostre o @ conectado aparecendo no perfil.
4. *(legenda: "The user approves a post created in the app and schedules it.")*
   **Aprovações** → aprove uma arte com data e deixe marcado "Publicar automaticamente".
5. *(legenda: "instagram_business_content_publish: the post is published to Instagram.")*
   No **Calendário**, abra o item → **Publicar agora** → espere o selo **📸 Publicado ↗**.
6. *(legenda: "The post is live on Instagram.")*
   Clique no link e mostre o post no Instagram.
7. *(legenda: "The user can disconnect at any time.")*
   Mostre o botão de desconectar o Instagram.

## Etapa 6 — Fazer o pedido (30 min)
No app: **App Review → Permissions and features**. Peça **Advanced Access** para as duas permissões abaixo.
Em cada uma, cole o texto, envie o vídeo e informe a conta de revisor (Etapa 4).

**instagram_business_basic**
```
Galhos is a social media management platform for small businesses in Brazil. After the user connects their
Instagram professional account, we use instagram_business_basic to read the account's username, profile
picture and account ID, so the user can see which account is connected and choose it when scheduling posts.
We do not read followers, messages or any other personal data.
```

**instagram_business_content_publish**
```
Users create posts (images, carousels, reels and stories) inside Galhos, approve them and choose a date.
We use instagram_business_content_publish to publish those approved posts to the user's own Instagram
professional account at the scheduled time. Nothing is published without the user's approval, and the
user can cancel a scheduled post or disconnect the account at any time.
```

**Instruções para o revisor** (campo "Testing instructions"):
```
1. Go to https://SEU-DOMINIO and log in with: E-MAIL / SENHA
2. Open "Perfis e redes" (Profiles) and click "Conectar Instagram" to connect a test Instagram professional account.
3. Open "Aprovações", approve any item with a date, keeping "Publicar automaticamente" checked.
4. Open "Calendário" (Calendar), open the item and click "Publicar agora" (Publish now).
5. The status changes to "Publicado" with a link to the live post.
```

Envie. Se a Meta pedir ajustes, ela explica o motivo: me mande o texto da resposta que eu ajusto o site ou o pedido.

## Etapa 7 — Depois de aprovado (5 min)
1. No app da Meta, mude de **Development** para **Live**.
2. Na Vercel, adicione a variável **`PUBLICACAO_AUTOMATICA`** com o valor **`liberada`** e faça Redeploy.
   A página de vendas e os planos param de mostrar "em breve".
3. Avise os clientes: em **Perfis e redes → Conectar Instagram**, e os posts passam a sair sozinhos.

O "Postar em um toque" continua existindo para quem preferir postar na mão.
