-- 012: IAs novas de imagem e vídeo (dez/2026).
-- Imagens: Nano Banana 3 (padrão), MAI-Image 2.7 Flash, MAI-Image 2.7, GPT Image 2.6.
-- Vídeos (aba Vídeo): MiniMax H3 (padrão), MAGI-2, Wan 3.0. Seedance: 2.5 e 2.5 Flash.
-- O Veo e os Nano Banana antigos saem dos planos (quem estava neles passa sozinho para o recomendado).
-- Pode rodar mais de uma vez.

-- 1) Preços em US$ (iguais aos do fal.ai; nas IAs cobradas por token, um pouco acima para não dar prejuízo).
update public.config_global set precos = precos
  || jsonb_build_object('imagem', coalesce(precos->'imagem', '{}'::jsonb) || '{
        "google/nano-banana-3": 0.045,
        "microsoft/mai-image-2.7/flash": 0.013,
        "microsoft/mai-image-2.7": 0.04,
        "openai/gpt-image-2.6": 0.22
     }'::jsonb)
  || jsonb_build_object('veo_por_segundo', coalesce(precos->'veo_por_segundo', '{}'::jsonb) || '{
        "minimax/h3": 0.06,
        "sand-ai/magi-2": 0.10,
        "alibaba/wan-3.0": 0.10
     }'::jsonb)
  || jsonb_build_object('seedance_por_segundo', '{"480p": 0.2205, "720p": 0.473, "1080p": 1.164}'::jsonb)
  || jsonb_build_object('seedance_flash_por_segundo', '{"480p": 0.1345, "720p": 0.3024}'::jsonb)
where id = 1;

-- 2) O que cada plano libera (a primeira de cada lista é a recomendada).
update public.planos set recursos = recursos
  || '{"imagem": ["google/nano-banana-3", "microsoft/mai-image-2.7/flash"], "veo": ["minimax/h3"]}'::jsonb
where id in ('teste', 'essencial');

update public.planos set recursos = recursos
  || '{"imagem": ["google/nano-banana-3", "microsoft/mai-image-2.7/flash", "microsoft/mai-image-2.7"],
       "veo": ["minimax/h3", "sand-ai/magi-2", "alibaba/wan-3.0"]}'::jsonb
where id = 'profissional';

update public.planos set recursos = recursos
  || '{"imagem": ["google/nano-banana-3", "microsoft/mai-image-2.7/flash", "microsoft/mai-image-2.7", "openai/gpt-image-2.6"],
       "veo": ["minimax/h3", "sand-ai/magi-2", "alibaba/wan-3.0"]}'::jsonb
where id in ('premium', 'empresa');
