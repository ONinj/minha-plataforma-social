import PaginaTexto from "@/components/PaginaTexto";

export const metadata = { title: "Política de privacidade · Galhos" };

const contato = process.env.NEXT_PUBLIC_EMAIL_CONTATO;
const empresa = process.env.NEXT_PUBLIC_RAZAO_SOCIAL;
const cnpj = process.env.NEXT_PUBLIC_CNPJ;

export default function Privacidade() {
  const falarConosco = contato ? <a href={`mailto:${contato}`}>{contato}</a> : "o chat de suporte dentro da plataforma";
  return (
    <PaginaTexto titulo="Política de privacidade">
      <p>Última atualização: dezembro de 2026.</p>
      <h3>Quem somos</h3>
      <p>
        A Galhos{empresa ? ` (${empresa}${cnpj ? `, CNPJ ${cnpj}` : ""})` : ""} é uma plataforma para planejar, criar e publicar
        conteúdo em redes sociais com ajuda de inteligência artificial. Somos os responsáveis pelos dados tratados na
        plataforma, nos termos da Lei Geral de Proteção de Dados (LGPD). Contato: {falarConosco}.
      </p>
      <h3>Dados que coletamos</h3>
      <ul>
        <li>Dados da conta: nome, e-mail usado no login e membros da equipe que você convidar.</li>
        <li>Conteúdo que você cria ou envia: textos, conversas com a IA, imagens, vídeos, aprovações e calendário.</li>
        <li>Dados de cobrança: nome e CPF/CNPJ, enviados ao processador de pagamentos (Asaas) para emitir as cobranças.</li>
        <li>
          <b>Dados do Instagram</b> (só se você conectar uma conta profissional): identificador e nome de usuário da conta e um
          token de acesso, guardado criptografado. Depois de publicar, guardamos o identificador e o link de cada post publicado
          pela Galhos. Não lemos seguidores, mensagens, comentários nem dados de outras pessoas.
        </li>
        <li>Dados técnicos: registros de acesso e de uso dos créditos, para segurança e cobrança.</li>
      </ul>
      <h3>Como usamos os dados do Instagram</h3>
      <ul>
        <li>Mostrar qual conta está conectada a cada perfil (permissão <i>instagram_business_basic</i>).</li>
        <li>
          Publicar, na data escolhida, somente os posts que você criou e aprovou na Galhos (permissão
          <i> instagram_business_content_publish</i>). Nada é publicado sem a sua aprovação.
        </li>
      </ul>
      <p>
        Não vendemos dados, não usamos os dados do Instagram para publicidade e não os compartilhamos com terceiros, exceto os
        provedores que operam a plataforma, listados abaixo.
      </p>
      <h3>Com quem compartilhamos</h3>
      <ul>
        <li>Supabase e Vercel: hospedagem do banco de dados, dos arquivos (em armazenamento privado) e do site.</li>
        <li>Anthropic e fal.ai: geram textos, imagens e vídeos a partir dos pedidos que você faz.</li>
        <li>Asaas: cobranças. Metricool: somente se você ligar a sua conta do Metricool.</li>
      </ul>
      <h3>Por quanto tempo guardamos</h3>
      <ul>
        <li>Conexão com o Instagram: até você desconectar, remover a Galhos pelo Instagram ou excluir a conta. Nesses casos, o token e os dados da conta do Instagram são apagados na hora.</li>
        <li>Conta e conteúdo: enquanto a conta existir; apagados em até 30 dias após o pedido de exclusão.</li>
        <li>Registros de cobrança: pelo prazo exigido por lei.</li>
      </ul>
      <h3>Seus direitos</h3>
      <p>
        Você pode acessar, corrigir, pedir uma cópia e excluir seus dados, e desconectar o Instagram a qualquer momento em Perfis e
        redes. Veja como em <a href="/exclusao-de-dados">Exclusão de dados</a>. Para qualquer pedido, fale conosco por{" "}
        {falarConosco}.
      </p>
    </PaginaTexto>
  );
}
