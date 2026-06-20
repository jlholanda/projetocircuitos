#!/bin/bash
# Backup the local database data into seed.sql so it's portable.
# This ensures that when someone else runs 'npx supabase start' or 'npx supabase db reset',
# the data is automatically imported.

echo "Iniciando backup dos dados do Supabase Local..."
npx supabase db dump --data-only --local -f supabase/seed.sql

if [ $? -eq 0 ]; then
  echo "✅ Backup concluído com sucesso!"
  echo "Todos os seus obstáculos e vibrações mapeados foram salvos em 'supabase/seed.sql'."
  echo "Dica: Você já pode zipar a pasta do projeto. No novo PC, basta rodar 'npx supabase start' ou 'npx supabase db reset' e tudo será restaurado automaticamente!"
else
  echo "❌ Erro ao fazer o backup. Verifique se o Docker e o Supabase Local estão rodando."
fi
