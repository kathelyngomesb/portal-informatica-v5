// Kathelyn Gomes Batista e Karolayne Oliveira da Silva 
const express = require('express');
const path = require('path');
const fs = require('fs');
const { randomUUID } = require('crypto');
const app = express();
const PORT = process.env.PORT || 3000;
const pastaDados = path.join(__dirname, 'dados');
// Identificadores aceitos são nomes simples, sem caminhos ou extensões.
const idRegistroValido = /^[a-zA-Z0-9_-]{1,100}$/;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: false, limit: '16kb' }));

app.get('/', (req, res) => res.render('index', { titulo: 'Início' }));
app.get('/sobre', (req, res) => res.render('sobre', { titulo: 'Sobre' }));
app.get('/servicos', (req, res) => res.render('servicos', { titulo: 'Serviços' }));
app.get('/contato', (req, res) => res.render('contato', { titulo: 'Contato' }));
app.get('/sucesso', (req, res) => res.render('sucesso', { titulo: 'Confirmação', salvo: false }));
app.get('/erro', (req, res) => res.render('erro', { titulo: 'Erro', mensagem: 'Nenhum erro de gravação foi informado.' }));

// Atividade 4: lê os JSONs gravados e envia um vetor para o EJS.
app.get('/registros', async (req, res) => {
  const registros = [];
  let arquivosIgnorados = 0;

  try {
    const arquivos = await fs.promises.readdir(pastaDados, { withFileTypes: true });

    for (const arquivo of arquivos) {
      if (!arquivo.isFile() || !arquivo.name.endsWith('.json')) {
        continue;
      }

      const id = arquivo.name.slice(0, -5);
      if (!idRegistroValido.test(id)) {
        arquivosIgnorados++;
        continue;
      }

      try {
        const caminho = path.join(pastaDados, arquivo.name);
        const conteudo = await fs.promises.readFile(caminho, 'utf8');
        const dados = JSON.parse(conteudo);

        // Evita que um arquivo inválido interrompa a listagem dos demais.
        if (!dados || !['nome', 'assunto', 'mensagem'].every(campo =>
          typeof dados[campo] === 'string')) {
          arquivosIgnorados++;
          continue;
        }

        // O nome exclusivo do arquivo identifica o item sem depender do índice.
        registros.push({ ...dados, id });
      } catch (erro) {
        if (erro instanceof SyntaxError || erro.code === 'ENOENT') {
          arquivosIgnorados++;
          continue;
        }
        throw erro;
      }
    }
  } catch (erro) {
    // A pasta ainda não existe quando nenhum formulário foi enviado.
    if (erro.code !== 'ENOENT') {
      console.error(erro);
      return res.status(500).render('erro', {
        titulo: 'Erro',
        mensagem: 'Não foi possível ler os registros.'
      });
    }
  }

  res.render('registros', {
    titulo: 'Registros',
    registros,
    arquivosIgnorados
  });
});

// Atividade 5: remove o arquivo JSON correspondente ao item selecionado.
app.post('/excluir', async (req, res) => {
  const { id } = req.body || {};

  if (typeof id !== 'string' || !idRegistroValido.test(id)) {
    return res.status(400).render('erro', {
      titulo: 'Erro',
      mensagem: 'Identificador de registro inválido.'
    });
  }

  const arquivo = path.join(pastaDados, id + '.json');

  try {
    await fs.promises.unlink(arquivo);
  } catch (erro) {
    // Se o registro já foi removido, basta reexibir a lista atual.
    if (erro.code !== 'ENOENT') {
      console.error(erro);
      return res.status(500).render('erro', {
        titulo: 'Erro',
        mensagem: 'Não foi possível excluir o registro.'
      });
    }
  }

  // Redireciona para a rota GET, que reconstrói o vetor a partir dos arquivos.
  res.redirect(303, '/registros');
});

// Recebe os campos do formulário e grava um JSON por envio.
app.post('/salvar', (req, res) => {
  const { nome, assunto, mensagem } = req.body || {};
  const campos = [nome, assunto, mensagem];
  if (campos.some(campo => typeof campo !== 'string' || !campo.trim()) ||
      nome.length > 100 || assunto.length > 100 || mensagem.length > 2000) {
    return res.status(400).render('erro', { titulo: 'Erro', mensagem: 'Preencha todos os campos respeitando os limites indicados.' });
  }
  const dados = { nome: nome.trim(), assunto: assunto.trim(), mensagem: mensagem.trim() };
  const arquivo = path.join(pastaDados, randomUUID() + '.json');

  // Cria a pasta, se necessário, sem bloquear o servidor.
  fs.mkdir(pastaDados, { recursive: true }, (erroPasta) => {
    if (erroPasta) {
      console.error(erroPasta);
      return res.status(500).render('erro', { titulo: 'Erro', mensagem: 'Não foi possível preparar o armazenamento.' });
    }
    // Desafio: writeFile é assíncrono. Só confirma após gravar.
    fs.writeFile(arquivo, JSON.stringify(dados, null, 2), { encoding: 'utf8', flag: 'wx' }, (erro) => {
      if (erro) {
        console.error(erro);
        return res.status(500).render('erro', { titulo: 'Erro', mensagem: 'Não foi possível salvar os dados.' });
      }
      res.render('sucesso', { titulo: 'Dados salvos', salvo: true });
    });
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
