# Preservação local e recuperação — 15/12/2026

## Objetivo

Permitir uma limpeza posterior de `Dev` sem perder código, rascunhos históricos e materiais de apresentação. Esta tarefa **não autoriza nem executa exclusão**. O inventário local detalhado permanece em `Downloads/Coreletter-Preservacao-20261215/`, com as relações pasta/branch/commit.

## Cópias independentes

| Conteúdo | Cópia remota | Cópia local fora de Dev |
| --- | --- | --- |
| Produto integrado e branches existentes | `Pemonition/Coreletter` | `Coreletter-all-refs-20261215.bundle` |
| Stash e revisões recuperadas | Ramo histórico e bundle em release privada de aprendizado | Bundle com referências `refs/preservation/recovered/` |
| Site, apresentação, mídia e entrega | Ramo `docs/delivery-map-20261215` em `Pemonition/Coreletter-presentation-site` e publicação Sites | `Coreletter-presentation-20261215.bundle` |
| Materiais de aprendizado completos | Release `archive-20261215`, repositório privado de aprendizado | `coreletter-learning-materials-20261215.zip` + manifesto |
| PostgreSQL local, logs e evidências ignoradas | **Não publicados**, por poderem conter estado privado | `LOCAL-ONLY-runtime-evidence-and-postgres.zip` + manifesto local |

Os caminhos acima são relativos a `Downloads/Coreletter-Preservacao-20261215/`. Mantenha essa pasta fora da limpeza de Dev. Uma cópia no mesmo disco protege contra exclusão da pasta, mas não contra falha do disco; os itens LOCAL-ONLY ainda precisam de uma cópia privada em outro dispositivo antes de apagar seus originais se forem necessários.

## Recuperar o código canônico

```powershell
git clone https://github.com/Pemonition/Coreletter.git
git clone https://github.com/Pemonition/Coreletter-presentation-site.git
```

Leia os READMEs de cada repositório. Os ramos documentais ainda precisam de revisão antes de se tornarem a main. Para acessar uma entrega preservada no site:

```powershell
git -C Coreletter-presentation-site switch docs/delivery-map-20261215
```

Para um bundle completo, use um diretório novo e vazio:

```powershell
git clone --mirror Coreletter-all-refs-20261215.bundle coreletter-recovery.git
git -C coreletter-recovery.git fsck --full
git -C coreletter-recovery.git for-each-ref refs/preservation/recovered/
```

Para criar uma cópia de trabalho de uma revisão recuperada sem alterar outra pasta:

```powershell
git clone coreletter-recovery.git coreletter-inspection
git -C coreletter-inspection switch --detach <SHA-do-manifesto>
```

O bundle é para recuperação, não para implantar todas as branches. Não use `push --mirror` contra o repositório público: isso poderia sobrescrever referências ou publicar histórico que precisa de revisão.

## Recuperar aprendizado e mídia

O proprietário pode clonar `Pemonition/Coreletter-learning-archive`, baixar a release privada `archive-20261215` e executar:

```powershell
python verify_archive.py <caminho-do-ZIP>
```

O verificador confere o SHA-256 completo e o hash de cada um dos 997 arquivos antes da extração. Os ZIPs originais de compartilhamento e os WAV/MP4 também estão preservados. Dependências e caches gerados excluídos constam no manifesto.

## Banco e configuração privada

Os diretórios PostgreSQL encontrados são estado local de execução, não código. A cópia LOCAL-ONLY não consulta produção, não exporta dados para GitHub e não estabelece que uma restauração funciona. Não envie esse ZIP à banca. Antes de descartar o banco que deseje manter, faça um dump consistente, teste sua restauração num ambiente isolado e guarde configurações/segredos em canal privado. Não inserir senhas, cookies, certificados ou `.env` em commits.

## Critérios antes de limpar

1. Confirmar URLs e commits dos ramos/PRs documentais, incluindo site e stash histórico.
2. Confirmar que os assets remotos da release privada estão completos e que seus hashes correspondem aos arquivos locais.
3. Confirmar uma restauração a partir do bundle; para Git, isso foi conferido com clone independente e `fsck`.
4. Guardar os itens LOCAL-ONLY num destino privado independente se ainda forem necessários. Restauração PostgreSQL ainda não foi testada.
5. Capturar quaisquer mudanças novas feitas depois de 15/12/2026. O inventário é um recorte, não monitoramento contínuo.
6. Só então decidir quais worktrees remover. Trabalhar a partir do repositório proprietário com as ferramentas Git; não apagar `.git` ou a pasta principal enquanto worktrees dependentes permanecerem.

Nenhuma limpeza está marcada como executada. Existência de código e evidências históricas não substitui ensaio humano nem aceite acadêmico.
