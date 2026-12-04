// node --test video/gerador/*.test.mjs   (roda na CI, job "video")
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { composicao, escapar, foiEditada, roteiroDeComparacao, roteiroDeHistoria, tempos, validarRoteiro } from "./lib.mjs";

const base = () => ({
  versao: 1,
  id: "teste",
  titulo: "Teste",
  cenas: [
    { tipo: "abertura", duracao: 5, titulo: "Olá" },
    { tipo: "etapa", duracao: 4, numero: 1, titulo: "Coleta", texto: "Feeds", itens: ["a", "b"] },
    { tipo: "comparacao", duracao: 6, titulo: "Fontes", afirmacoes: [{ status: "divergente", texto: "Datas", fontes: ["A", "B"] }] },
  ],
});

test("roteiro do vídeo institucional é válido", async () => {
  const r = JSON.parse(await readFile(new URL("../roteiros/como-funciona.json", import.meta.url), "utf8"));
  assert.deepEqual(validarRoteiro(r), []);
});

test("composição gerada no repositório está em dia com o roteiro", async () => {
  const r = JSON.parse(await readFile(new URL("../roteiros/como-funciona.json", import.meta.url), "utf8"));
  const gerada = await readFile(new URL("../composicoes/como-funciona/index.html", import.meta.url), "utf8");
  assert.equal(gerada, composicao(r), "rode: node video/gerador/gerar.mjs video/roteiros/como-funciona.json");
});

test("todos os erros vêm de uma vez", () => {
  const r = base();
  r.id = "Com Espaço";
  r.cenas[0].duracao = 1;
  r.cenas[1].numero = 0;
  r.cenas[2].afirmacoes[0].status = "verdadeiro";
  const erros = validarRoteiro(r);
  assert.equal(erros.length, 4, erros.join("\n"));
  assert.ok(erros.some((e) => e.startsWith("id:")));
  assert.ok(erros.some((e) => e.includes("status")));
});

test("rejeita texto longo, quebra de linha, tipo desconhecido e duração total acima de 3 min", () => {
  const r = base();
  r.cenas[0].titulo = "x".repeat(71);
  r.cenas[1].texto = "linha 1\nlinha 2";
  r.cenas.push({ tipo: "video-externo", duracao: 5, titulo: "?" });
  for (let i = 0; i < 6; i++) r.cenas.push({ tipo: "texto", duracao: 30, titulo: "t", texto: "x" });
  const erros = validarRoteiro(r).join("\n");
  assert.match(erros, /titulo: até 70/);
  assert.match(erros, /uma linha só/);
  assert.match(erros, /tipo: um de/);
  assert.match(erros, /duração total/);
});

test("cenas começam quando a anterior termina e a duração da raiz é a soma", () => {
  const r = base();
  assert.deepEqual(tempos(r).map((t) => t.inicio), [0, 5, 9]);
  const html = composicao(r);
  assert.match(html, /data-composition-id="teste" data-start="0" data-duration="15"/);
  assert.match(html, /id="teste-c2" class="clip cena cena-comparacao" data-start="9" data-duration="6"/);
});

test("regras do HyperFrames: raiz sem <template>, timeline com a mesma chave, sem <br>, fonte com @font-face, .clip não é animado", () => {
  const html = composicao(base());
  assert.doesNotMatch(html, /<template/);
  assert.match(html, /window\.__timelines\["teste"\] = tl/);
  assert.match(html, /gsap\.timeline\(\{ paused: true \}\)/);
  assert.doesNotMatch(html, /<br/i);
  assert.match(html, /@font-face \{ font-family: "DM Sans"/);
  assert.doesNotMatch(html, /tl\.\w+\("[^"]*\.clip/);
  assert.doesNotMatch(html, /autoAlpha|visibility|Math\.random|Date\.now/);
  // Cada cena termina antes ou no fim da raiz (lint clip_ends_past_root_duration).
  const raiz = Number(html.match(/data-start="0" data-duration="([\d.]+)"/)[1]);
  for (const [, ini, dur] of html.matchAll(/class="clip[^"]*" data-start="([\d.]+)" data-duration="([\d.]+)"/g))
    assert.ok(Number(ini) + Number(dur) <= raiz);
});

test("texto do roteiro nunca vira HTML (roteiro pode vir de IA)", () => {
  const r = base();
  r.cenas[0].titulo = '<script>alert(1)</script> & "aspas"';
  r.cenas[2].afirmacoes[0].fontes = ["<img src=x onerror=alert(1)>"];
  const html = composicao(r);
  assert.doesNotMatch(html, /<script>alert/);
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; &quot;aspas&quot;/);
  assert.equal(escapar("a'b"), "a&#39;b");
});

test("composição recusa roteiro inválido", () => {
  const r = base();
  r.cenas = [];
  assert.throws(() => composicao(r), /Roteiro inválido/);
});

test("roteiro a partir de uma comparação (contrato v1) usa os nomes dos veículos e passa na validação", () => {
  const a = "11111111-1111-1111-1111-111111111111";
  const b = "22222222-2222-2222-2222-222222222222";
  const comparacao = {
    storyId: "abcdef12-0000-0000-0000-000000000000",
    simulated: true,
    sources: [
      { itemId: a, sourceName: "Tecnoblog", title: "Caixa confirma vazamento\nde dados" },
      { itemId: b, sourceName: "TecMundo", title: "Vazamento na Caixa" },
    ],
    claims: [
      { id: "c1", text: "2 fontes noticiam o mesmo acontecimento.", status: "concordante", supportedBy: [a, b], contradictedBy: [], evidence: [] },
      { id: "c2", text: "Só o Tecnoblog cita o número.", status: "unica_fonte", supportedBy: [], contradictedBy: [], evidence: [{ itemId: a, quote: "7,6 milhões" }] },
      { id: "c3", text: "Status desconhecido é ignorado", status: "verdadeiro", supportedBy: [a], contradictedBy: [], evidence: [] },
    ],
  };
  const r = roteiroDeComparacao(comparacao);
  assert.deepEqual(validarRoteiro(r), []);
  assert.equal(r.id, "historia-abcdef12");
  assert.equal(r.cenas[0].titulo, "Caixa confirma vazamento de dados");
  const comp = r.cenas.find((c) => c.tipo === "comparacao");
  assert.equal(comp.afirmacoes.length, 2);
  assert.deepEqual(comp.afirmacoes[0].fontes, ["Tecnoblog", "TecMundo"]);
  assert.deepEqual(comp.afirmacoes[1].fontes, ["Tecnoblog"]);
  assert.match(r.cenas.at(-1).texto, /simulada/);
});

test("roteiro visual de história usa manchetes distintas e escapa texto externo", () => {
  const roteiro = roteiroDeHistoria({
    storyId: "11111111-1111-1111-1111-111111111111",
    title: "  Notícia   <sobre ciência>  ",
    sources: [
      { sourceId: "fonte-a", sourceName: "Jornal A", title: "Título A", summary: "Um resumo curto da fonte A." },
      { sourceId: "fonte-a", sourceName: "Jornal A duplicado", title: "Duplicado" },
      { sourceId: "fonte-b", sourceName: "Jornal B", title: "Título B", summary: "Um resumo curto da fonte B." },
    ],
  });
  assert.equal(roteiro.id, "story-11111111111111111111111111111111");
  assert.deepEqual(validarRoteiro(roteiro), []);
  assert.equal(roteiro.cenas[1].texto, "Um resumo curto da fonte A.");
  assert.equal(roteiro.cenas[2].texto, "Um resumo curto da fonte B.");
  assert.match(roteiro.narracao, /Jornal B informa: Um resumo curto da fonte B/);
  const html = composicao(roteiro);
  assert.doesNotMatch(html, /<sobre ciência>/);
  assert.match(html, /&lt;sobre ciência&gt;/);
  assert.match(html, /Ilustração conceitual original/);
  assert.match(html, /aria-label="Ilustração editorial abstrata original"/);
  assert.match(html, /Título B/);
  const otherHtml = composicao(roteiroDeHistoria({
    storyId: "outra-historia",
    title: "Uma história de economia",
    sources: [
      { sourceId: "a", sourceName: "Jornal A", title: "Título A" },
      { sourceId: "b", sourceName: "Jornal B", title: "Título B" },
    ],
  }));
  assert.notEqual(html.match(/<svg class="ilustracao"[^]*?<\/svg>/)?.[0], otherHtml.match(/<svg class="ilustracao"[^]*?<\/svg>/)?.[0]);
});

test("narração local acompanha o tempo do áudio e não recebe um caminho remoto", () => {
  const roteiro = roteiroDeHistoria({
    storyId: "historia-audio",
    title: "Notícia com narração",
    sources: [
      { sourceId: "a", sourceName: "Jornal A", title: "Manchete A", summary: "Resumo A com contexto." },
      { sourceId: "b", sourceName: "Jornal B", title: "Manchete B", summary: "Resumo B com contexto e detalhes." },
    ],
  }, { duracaoNarracao: 24 });
  roteiro.audio = "assets/narracao.wav";
  assert.equal(roteiro.cenas.reduce((total, cena) => total + cena.duracao, 0), 24);
  assert.deepEqual(validarRoteiro(roteiro), []);
  const html = composicao(roteiro);
  assert.match(html, /<audio[^>]+src="assets\/narracao\.wav"/);
  assert.doesNotMatch(html, /<audio[^>]+https?:/);
  assert.match(html, /data-duration="24"/);
  assert.deepEqual(validarRoteiro({ ...roteiro, audio: "https://example.invalid/audio.wav" }).filter(x => x.startsWith("audio:")), ["audio: caminho local assets/narracao.wav permitido"]);
});

test("roteiro visual recusa história com fonte única", () => {
  assert.throws(() => roteiroDeHistoria({ sources: [{ sourceId: "a", sourceName: "Jornal A" }] }), /duas fontes distintas/);
});

test("GSAP vem de arquivo local (com CDN o hyperframes check não acha a timeline)", async () => {
  const html = composicao(base());
  assert.match(html, /<script src="assets\/gsap\.min\.js"><\/script>/);
  assert.doesNotMatch(html, /https?:\/\//);
  const gsap = await readFile(new URL("../composicoes/como-funciona/assets/gsap.min.js", import.meta.url), "utf8");
  assert.match(gsap, /GSAP 3\.14\.2/);
  const lock = JSON.parse(await readFile(new URL("../package-lock.json", import.meta.url), "utf8"));
  assert.equal(lock.packages["node_modules/gsap"].version, "3.14.2", "marca/gsap.min.js e package-lock devem ter a mesma versão");
});

test("detecta composição editada à mão (não sobrescreve o trabalho do Studio)", () => {
  const html = composicao(base());
  assert.equal(foiEditada(html), false);
  assert.equal(foiEditada(html.replace("Olá", "Oi")), true);
  assert.equal(foiEditada("<html>sem assinatura</html>"), true);
});

test("cena de código: valida, escapa e não deixa trecho grande demais", async () => {
  const { destacar } = await import("./lib.mjs");
  const base = { versao: 1, id: "c", titulo: "C", cenas: [{ tipo: "codigo", duracao: 10, titulo: "T", texto: "Por quê", arquivo: "a/b.cs", linha: 1, linguagem: "csharp", codigo: 'if (x < 3) return "<b>";' }] };
  assert.deepEqual(validarRoteiro(base), []);
  const html = composicao(base);
  assert.doesNotMatch(html, /<b>/);
  assert.match(html, /&lt;b&gt;/);
  assert.match(html, /font-family: "JetBrains Mono"/);
  assert.match(destacar("SELECT \"Id\" FROM t -- nota", "sql"), /<span class="c-kw">SELECT<\/span> &quot;Id&quot;/);
  const grande = structuredClone(base);
  grande.cenas[0].codigo = Array.from({ length: 17 }, (_, i) => `linha ${i}`).join("\n");
  assert.match(validarRoteiro(grande).join(), /até 16 linhas na tela/);
  // Vídeo sem cena de código não muda (fonte e estilo de código só entram quando precisa).
  assert.doesNotMatch(composicao(JSON.parse(await readFile(new URL("../roteiros/como-funciona.json", import.meta.url), "utf8"))), /JetBrains/);
});

test("tour: trecho é achado pelo texto, não pelo número da linha", async () => {
  const { localizar } = await import("./tour.mjs");
  const antes = "a\nb\nfunction alvo() {\n  return 1;\n}\n";
  const depois = "linha nova\n" + antes; // alguém mexeu em OUTRA parte do arquivo
  const ancora = { de: "function alvo()", ate: "}" };
  assert.deepEqual(localizar(antes, ancora), [3, 5]);
  assert.deepEqual(localizar(depois, ancora), [4, 6]);
  assert.deepEqual(localizar(antes, { ...ancora, antes: 1 }), [2, 5]);
  assert.throws(() => localizar(antes + "function alvo() {}\n", ancora), /aparece em 2/);
  assert.throws(() => localizar(antes, { de: "sumiu", ate: "}" }), /aparece em 0/);
  assert.throws(() => localizar(antes, { de: "function alvo()", ate: "nunca" }), /não encontrado/);
});

test("tour do código: roteiro em dia com a fonte e com os arquivos reais", async (t) => {
  const { trecho, localizar } = await import("./tour.mjs");
  const { existsSync } = await import("node:fs");
  const fonte = JSON.parse(await readFile(new URL("../roteiros/tour-do-codigo.fonte.json", import.meta.url), "utf8"));
  const salvo = JSON.parse(await readFile(new URL("../roteiros/tour-do-codigo.json", import.meta.url), "utf8"));
  assert.deepEqual(validarRoteiro(salvo), []);
  const codigo = salvo.cenas.filter((c) => c.tipo === "codigo");
  assert.deepEqual(codigo.map((c) => [c.titulo, c.arquivo]), fonte.partes.map((p) => [p.titulo, p.arquivo]), "roteiro desatualizado: rode node video/gerador/tour.mjs");
  // Falha só quando o CÓDIGO mostrado mudou (o vídeo estaria mentindo). Se o trecho apenas desceu ou subiu no arquivo
  // porque outra parte mudou, o teste passa e só avisa: o número da linha se atualiza na próxima geração do tour.
  const raiz = new URL("../../", import.meta.url);
  let conferidos = 0;
  for (const [i, p] of fonte.partes.entries()) {
    if (!existsSync(new URL(p.arquivo, raiz))) continue;
    const conteudo = await readFile(new URL(p.arquivo, raiz), "utf8");
    const linhas = localizar(conteudo, p, p.arquivo);
    assert.equal(codigo[i].codigo, trecho(conteudo, linhas), `${p.arquivo}: o trecho "${p.titulo}" mudou; rode node video/gerador/tour.mjs --docs docs/TOUR.md`);
    if (codigo[i].linha !== linhas[0]) t.diagnostic(`${p.arquivo}: trecho agora começa na linha ${linhas[0]} (roteiro diz ${codigo[i].linha}); gere o tour de novo quando quiser`);
    conferidos++;
  }
  assert.ok(conferidos >= 1, "nenhum arquivo do tour encontrado");
});

test("composição do tour commitada em dia com o roteiro", async () => {
  const r = JSON.parse(await readFile(new URL("../roteiros/tour-do-codigo.json", import.meta.url), "utf8"));
  const gerada = await readFile(new URL("../composicoes/tour-do-codigo/index.html", import.meta.url), "utf8");
  assert.equal(gerada, composicao(r), "rode: node video/gerador/gerar.mjs video/roteiros/tour-do-codigo.json");
});
