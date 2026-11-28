-- Fixtures locais 100% fictícias: não acessa feeds nem representa notícias, veículos ou pessoas reais.
-- Execute somente em uma base descartável chamada coreletter_demo*.
DO $$
BEGIN
    IF current_database() NOT LIKE 'coreletter_demo%' THEN
        RAISE EXCEPTION 'Use exclusivamente uma base descartável coreletter_demo*';
    END IF;
END $$;

-- Histórias cobrindo os temas exatos de frontend/src/main.ts (storyTopics):
-- tecnologia, ia, ciencia, espaco, economia, brasil-e-mundo e curiosidades.
-- Mantém os IDs 1..4 compatíveis com scripts/Test-Comparisons.ps1 (história 1 com 2 fontes; sem auditorias prévias).
-- Histórias 2, 3 e 4 têm 3 fontes cada e divergências numéricas detectáveis pelo SimulatedAuditor ("divergem").
INSERT INTO "Stories" (
    "Id", "Title", "Topic", "Status", "ItemCount", "SourceCount",
    "FirstPublishedAt", "LastPublishedAt", "UpdatedAt", "Attempts", "Version"
)
VALUES
    -- História 1 (ciencia, 2 fontes — compatível com Test-Comparisons.ps1)
    (
        '11111111-1111-4111-8111-000000000001'::uuid,
        'Consórcio Aurora testa sensores marinhos no litoral sul',
        'ciencia', 'agrupada', 2, 2,
        now() - interval '22 minutes', now() - interval '20 minutes', now(), 0, 1
    ),
    -- História 2 (tecnologia, 3 fontes, divergência 12% vs 15% de redução)
    (
        '11111111-1111-4111-8111-000000000002'::uuid,
        'Rede Solaris anuncia bateria modular para frotas urbanas',
        'tecnologia', 'agrupada', 3, 3,
        now() - interval '9 minutes', now() - interval '5 minutes', now(), 0, 1
    ),
    -- História 3 (economia, 3 fontes, divergência 12% vs 15% de expansão)
    (
        '11111111-1111-4111-8111-000000000003'::uuid,
        'Índice Sul-Atlântico registra alta no crédito para cooperativas regionais',
        'economia', 'agrupada', 3, 3,
        now() - interval '14 minutes', now() - interval '10 minutes', now(), 0, 1
    ),
    -- História 4 (ia, 3 fontes, divergência 2 milhões vs 450 mil estudantes)
    (
        '11111111-1111-4111-8111-000000000004'::uuid,
        'Fundação Lúmen libera tutor aberto de programação para escolas técnicas',
        'ia', 'agrupada', 3, 3,
        now() - interval '19 minutes', now() - interval '15 minutes', now(), 0, 1
    ),
    -- História 5 (espaco, 2 fontes)
    (
        '11111111-1111-4111-8111-000000000005'::uuid,
        'Sonda Mirante conclui mapeamento térmico de cratera lunar',
        'espaco', 'agrupada', 2, 2,
        now() - interval '29 minutes', now() - interval '25 minutes', now(), 0, 1
    ),
    -- História 6 (brasil-e-mundo, 2 fontes)
    (
        '11111111-1111-4111-8111-000000000006'::uuid,
        'Acordo entre portos do Atlântico padroniza alerta climático marítimo',
        'brasil-e-mundo', 'agrupada', 2, 2,
        now() - interval '39 minutes', now() - interval '35 minutes', now(), 0, 1
    ),
    -- História 7 (curiosidades, 2 fontes)
    (
        '11111111-1111-4111-8111-000000000007'::uuid,
        'Arquivo Nébula digitaliza mapas náuticos desenhados no século XVIII',
        'curiosidades', 'agrupada', 2, 2,
        now() - interval '49 minutes', now() - interval '45 minutes', now(), 0, 1
    ),
    -- História 8 (ciencia, 2 fontes)
    (
        '11111111-1111-4111-8111-000000000008'::uuid,
        'Instituto Prisma descreve bactéria capaz de degradar resina sintética',
        'ciencia', 'agrupada', 2, 2,
        now() - interval '59 minutes', now() - interval '55 minutes', now(), 0, 1
    ),
    -- História 9 (tecnologia, 2 fontes)
    (
        '11111111-1111-4111-8111-000000000009'::uuid,
        'Projeto Vértice reduz latência em redes comunitárias de rádio',
        'tecnologia', 'agrupada', 2, 2,
        now() - interval '69 minutes', now() - interval '65 minutes', now(), 0, 1
    ),
    -- História 10 (ia, 2 fontes)
    (
        '11111111-1111-4111-8111-000000000010'::uuid,
        'Laboratório Cobalto publica guia de transparência para modelos compactos',
        'ia', 'agrupada', 2, 2,
        now() - interval '79 minutes', now() - interval '75 minutes', now(), 0, 1
    )
ON CONFLICT ("Id") DO NOTHING;

INSERT INTO "FeedItems" (
    "Id", "SourceId", "SourceName", "Topic", "Url", "Title", "Summary",
    "PublishedAt", "CollectedAt", "Status", "Flags", "StoryId"
)
VALUES
    -- História 1: ciencia (2 fontes)
    (
        '22222222-2222-4222-8222-000000000011'::uuid,
        'observatorio-boreal', 'Observatório Boreal', 'ciencia',
        'https://observatorio-boreal.example.invalid/demo/aurora-sensores-1',
        'Consórcio Aurora testa sensores marinhos no litoral sul',
        'O experimento fictício do Consórcio Aurora mede temperatura e salinidade em águas rasas. A universidade parceira cedeu embarcações de apoio durante o outono.',
        now() - interval '22 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000001'::uuid
    ),
    (
        '22222222-2222-4222-8222-000000000012'::uuid,
        'diario-horizonte', 'Diário Horizonte', 'ciencia',
        'https://diario-horizonte.example.invalid/demo/aurora-sensores-2',
        'Sensores marinhos do Consórcio Aurora iniciam medições no litoral sul',
        'Os sensores marinhos do Consórcio Aurora transmitem boletins abertos a cada hora. Pescadores locais receberam treinamento para recolher boias soltas.',
        now() - interval '20 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000001'::uuid
    ),

    -- História 2: tecnologia (3 fontes; divergência: 12% de redução vs 15% de redução)
    (
        '22222222-2222-4222-8222-000000000021'::uuid,
        'gazeta-vetor', 'Gazeta Vetor', 'tecnologia',
        'https://gazeta-vetor.example.invalid/demo/solaris-bateria-1',
        'Rede Solaris anuncia bateria modular com 12% de redução no consumo energético',
        'Protótipo fictício da Rede Solaris registrou 12% de redução no consumo em frotas urbanas. O centro experimental em Campinas testa carcaças recicláveis desde fevereiro.',
        now() - interval '9 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000002'::uuid
    ),
    (
        '22222222-2222-4222-8222-000000000022'::uuid,
        'correio-meridian', 'Correio Meridian', 'tecnologia',
        'https://correio-meridian.example.invalid/demo/solaris-bateria-2',
        'Bateria modular da Rede Solaris atinge 15% de redução no consumo, diz boletim',
        'Segundo boletim técnico fictício, a bateria modular da Rede Solaris chegou a 15% de redução no consumo. A fabricante negocia linha piloto com consórcios estaduais.',
        now() - interval '7 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000002'::uuid
    ),
    (
        '22222222-2222-4222-8222-000000000023'::uuid,
        'boletim-solsticio', 'Boletim Solstício', 'tecnologia',
        'https://boletim-solsticio.example.invalid/demo/solaris-bateria-3',
        'Rede Solaris demonstra bateria modular para frotas de ônibus urbanos',
        'A demonstração fictícia da Rede Solaris ocorreu em pista fechada sem tabela oficial de preço. Engenheiros destacaram a troca rápida de módulos em garagens compactas.',
        now() - interval '5 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000002'::uuid
    ),

    -- História 3: economia (3 fontes; divergência: 12% de expansão vs 15% de expansão)
    (
        '22222222-2222-4222-8222-000000000031'::uuid,
        'diario-horizonte', 'Diário Horizonte', 'economia',
        'https://diario-horizonte.example.invalid/demo/credito-cooperativas-1',
        'Índice Sul-Atlântico aponta 12% de expansão no crédito para cooperativas regionais',
        'Relatório fictício do Índice Sul-Atlântico estima 12% de expansão nos contratos trimestrais. Economistas destacam queda nas despesas de armazenagem de grãos.',
        now() - interval '14 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000003'::uuid
    ),
    (
        '22222222-2222-4222-8222-000000000032'::uuid,
        'jornal-nebula', 'Jornal Nébula', 'economia',
        'https://jornal-nebula.example.invalid/demo/credito-cooperativas-2',
        'Crédito para cooperativas regionais registra 15% de expansão no trimestre',
        'Levantamento fictício da consultoria Orbe calcula 15% de expansão para cooperativas regionais. Projetos de geração solar lideraram os novos pedidos de financiamento.',
        now() - interval '12 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000003'::uuid
    ),
    (
        '22222222-2222-4222-8222-000000000033'::uuid,
        'cronica-pulsar', 'Crônica Pulsar', 'economia',
        'https://cronica-pulsar.example.invalid/demo/credito-cooperativas-3',
        'Índice Sul-Atlântico destaca alta no crédito para cooperativas regionais',
        'O boletim fictício não consolidou ainda os balanços de pequenas associações do interior. Diretores rurais pedem carência maior para renovação de tratores.',
        now() - interval '10 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000003'::uuid
    ),

    -- História 4: ia (3 fontes; divergência: 2 milhões de estudantes vs 450 mil estudantes)
    (
        '22222222-2222-4222-8222-000000000041'::uuid,
        'gazeta-vetor', 'Gazeta Vetor', 'ia',
        'https://gazeta-vetor.example.invalid/demo/lumen-tutor-1',
        'Fundação Lúmen libera tutor aberto de programação para 2 milhões de estudantes',
        'Iniciativa fictícia da Fundação Lúmen estima alcance de 2 milhões de estudantes em escolas técnicas. Professores voluntários revisaram todos os cadernos práticos.',
        now() - interval '19 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000004'::uuid
    ),
    (
        '22222222-2222-4222-8222-000000000042'::uuid,
        'observatorio-boreal', 'Observatório Boreal', 'ia',
        'https://observatorio-boreal.example.invalid/demo/lumen-tutor-2',
        'Tutor aberto de programação da Fundação Lúmen chega a 450 mil estudantes',
        'Na primeira etapa fictícia, o tutor de programação atenderá 450 mil estudantes em laboratórios públicos. O software roda localmente sem exigir conexão permanente.',
        now() - interval '17 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000004'::uuid
    ),
    (
        '22222222-2222-4222-8222-000000000043'::uuid,
        'boletim-solsticio', 'Boletim Solstício', 'ia',
        'https://boletim-solsticio.example.invalid/demo/lumen-tutor-3',
        'Escolas técnicas testam tutor aberto de programação da Fundação Lúmen',
        'Docentes avaliaram a clareza das explicações durante oficinas fictícias de duas semanas. A coordenação prometeu publicar auditoria de acessibilidade até junho.',
        now() - interval '15 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000004'::uuid
    ),

    -- História 5: espaco (2 fontes)
    (
        '22222222-2222-4222-8222-000000000051'::uuid,
        'observatorio-boreal', 'Observatório Boreal', 'espaco',
        'https://observatorio-boreal.example.invalid/demo/sonda-mirante-1',
        'Sonda Mirante conclui mapeamento térmico de cratera lunar',
        'Missão fictícia da Sonda Mirante registrou variações abruptas de calor nas paredes internas. Os arquivos brutos ficarão abertos para astrônomos universitários.',
        now() - interval '29 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000005'::uuid
    ),
    (
        '22222222-2222-4222-8222-000000000052'::uuid,
        'cronica-pulsar', 'Crônica Pulsar', 'espaco',
        'https://cronica-pulsar.example.invalid/demo/sonda-mirante-2',
        'Mapeamento térmico da Sonda Mirante detalha sombra em cratera lunar',
        'Engenheiros da missão fictícia destacaram a estabilidade das câmeras infravermelhas. A próxima órbita testará comunicações ópticas com estações terrestres.',
        now() - interval '25 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000005'::uuid
    ),

    -- História 6: brasil-e-mundo (2 fontes)
    (
        '22222222-2222-4222-8222-000000000061'::uuid,
        'correio-meridian', 'Correio Meridian', 'brasil-e-mundo',
        'https://correio-meridian.example.invalid/demo/portos-alerta-1',
        'Acordo entre portos do Atlântico padroniza alerta climático marítimo',
        'O protocolo fictício unifica boletins de ressaca e ventos fortes entre terminais costeiros. Capitanias regionais vão compartilhar radares meteorológicos em tempo real.',
        now() - interval '39 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000006'::uuid
    ),
    (
        '22222222-2222-4222-8222-000000000062'::uuid,
        'diario-horizonte', 'Diário Horizonte', 'brasil-e-mundo',
        'https://diario-horizonte.example.invalid/demo/portos-alerta-2',
        'Portos do Atlântico assinam acordo para alerta climático marítimo comum',
        'Autoridades portuárias fictícias planejam exercícios simulados antes do inverno. Empresas de navegação terão acesso gratuito ao formato aberto de avisos.',
        now() - interval '35 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000006'::uuid
    ),

    -- História 7: curiosidades (2 fontes)
    (
        '22222222-2222-4222-8222-000000000071'::uuid,
        'jornal-nebula', 'Jornal Nébula', 'curiosidades',
        'https://jornal-nebula.example.invalid/demo/mapas-nauticos-1',
        'Arquivo Nébula digitaliza mapas náuticos desenhados no século XVIII',
        'A coleção fictícia reúne pranchas desenhadas à mão com rotas comerciais antigas. Restauradores usaram iluminação fria para preservar pigmentos minerais raros.',
        now() - interval '49 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000007'::uuid
    ),
    (
        '22222222-2222-4222-8222-000000000072'::uuid,
        'boletim-solsticio', 'Boletim Solstício', 'curiosidades',
        'https://boletim-solsticio.example.invalid/demo/mapas-nauticos-2',
        'Mapas náuticos do século XVIII ganham acervo digital no Arquivo Nébula',
        'Pesquisadores fictícios disponibilizaram busca por portos e constelações anotadas nas margens. Escolas públicas receberão exposições itinerantes impressas.',
        now() - interval '45 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000007'::uuid
    ),

    -- História 8: ciencia (2 fontes)
    (
        '22222222-2222-4222-8222-000000000081'::uuid,
        'observatorio-boreal', 'Observatório Boreal', 'ciencia',
        'https://observatorio-boreal.example.invalid/demo/prisma-bacteria-1',
        'Instituto Prisma descreve bactéria capaz de degradar resina sintética',
        'Pesquisa fictícia do Instituto Prisma observou enzimas ativas em temperatura ambiente. O ensaio ainda está restrito a biorreatores pequenos de bancada.',
        now() - interval '59 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000008'::uuid
    ),
    (
        '22222222-2222-4222-8222-000000000082'::uuid,
        'gazeta-vetor', 'Gazeta Vetor', 'ciencia',
        'https://gazeta-vetor.example.invalid/demo/prisma-bacteria-2',
        'Bactéria estudada no Instituto Prisma quebra resina sintética em laboratório',
        'Os autores do estudo fictício ressaltam que a escala industrial exige anos de validação. Cooperativas de reciclagem acompanham os testes iniciais.',
        now() - interval '55 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000008'::uuid
    ),

    -- História 9: tecnologia (2 fontes)
    (
        '22222222-2222-4222-8222-000000000091'::uuid,
        'cronica-pulsar', 'Crônica Pulsar', 'tecnologia',
        'https://cronica-pulsar.example.invalid/demo/vertice-radio-1',
        'Projeto Vértice reduz latência em redes comunitárias de rádio',
        'Novo protocolo fictício do Projeto Vértice melhora chamadas de voz em vilarejos isolados. Antenas direcionais de baixo custo foram montadas por técnicos locais.',
        now() - interval '69 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000009'::uuid
    ),
    (
        '22222222-2222-4222-8222-000000000092'::uuid,
        'correio-meridian', 'Correio Meridian', 'tecnologia',
        'https://correio-meridian.example.invalid/demo/vertice-radio-2',
        'Redes comunitárias de rádio ganham menos latência com o Projeto Vértice',
        'O firmware fictício consome pouca bateria em painéis solares domésticos. Documentação completa foi publicada sob licença aberta para associações rurais.',
        now() - interval '65 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000009'::uuid
    ),

    -- História 10: ia (2 fontes)
    (
        '22222222-2222-4222-8222-000000000101'::uuid,
        'gazeta-vetor', 'Gazeta Vetor', 'ia',
        'https://gazeta-vetor.example.invalid/demo/cobalto-guia-1',
        'Laboratório Cobalto publica guia de transparência para modelos compactos',
        'O manual fictício do Laboratório Cobalto propõe fichas padronizadas de limitações e custo energético. Pesquisadores independentes colaboraram nos exemplos práticos.',
        now() - interval '79 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000010'::uuid
    ),
    (
        '22222222-2222-4222-8222-000000000102'::uuid,
        'jornal-nebula', 'Jornal Nébula', 'ia',
        'https://jornal-nebula.example.invalid/demo/cobalto-guia-2',
        'Guia de transparência do Laboratório Cobalto foca modelos compactos',
        'A publicação fictícia recomenda testes reproduzíveis sem depender de nuvem paga. Empresas de pequeno porte destacaram a lista de verificação de privacidade.',
        now() - interval '75 minutes', now(), 'triado', '',
        '11111111-1111-4111-8111-000000000010'::uuid
    )
ON CONFLICT ("Url") DO NOTHING;
