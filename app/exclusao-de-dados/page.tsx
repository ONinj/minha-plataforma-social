import PaginaTexto from "@/components/PaginaTexto";

export const metadata = { title: "Exclusão de dados · Galhos" };

const contato = process.env.NEXT_PUBLIC_EMAIL_CONTATO;

export default async function ExclusaoDeDados({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const bruto = (await searchParams).codigo;
  const codigo = typeof bruto === "string" && /^GLH-[0-9A-F]{10}$/.test(bruto) ? bruto : null;
  return (
    <PaginaTexto titulo="Como excluir seus dados">
      {codigo && (
        <div className="cartao" style={{ marginBottom: 20 }}>
          <h3 style={{ marginTop: 0 }}>Pedido de exclusão recebido</h3>
          <p>
            Código de confirmação: <b>{codigo}</b>
          </p>
          <p>
            Apagamos a conexão com o Instagram (identificador, nome de usuário e token de acesso), cancelamos as publicações
            que ainda iam sair por ela e removemos os links dos posts publicados. Para apagar também a sua conta e o conteúdo
            criado na Galhos, siga o passo 3 abaixo.
          </p>
        </div>
      )}
      <h3>1. Desconectar o Instagram pela Galhos</h3>
      <ol>
        <li>Entre na Galhos e abra Perfis e redes.</li>
        <li>No cartão do Instagram, clique em Desconectar. O token de acesso e os dados da conta do Instagram são apagados na hora.</li>
      </ol>
      <h3>2. Remover a Galhos pelo Instagram</h3>
      <ol>
        <li>No Instagram, abra Configurações → Apps e sites (ou Segurança → Apps e sites).</li>
        <li>
          Remova a <b>Galhos</b>. A Meta nos avisa automaticamente e apagamos a conexão. Se você pedir a exclusão dos dados por
          ali, apagamos tudo o que recebemos do Instagram e você recebe um código de confirmação.
        </li>
      </ol>
      <h3>3. Excluir a conta e todos os dados</h3>
      <p>
        Peça a exclusão {contato ? <>pelo e-mail <a href={`mailto:${contato}`}>{contato}</a></> : "pelo chat de suporte dentro da plataforma"},
        usando o mesmo e-mail da sua conta. Em até 30 dias apagamos a conta, os perfis, as conversas, os arquivos e as
        conexões com redes sociais. Os registros de cobrança podem ser mantidos pelo prazo exigido por lei.
      </p>
    </PaginaTexto>
  );
}
