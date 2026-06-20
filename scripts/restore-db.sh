#!/bin/bash
# Restore the local database from seed.sql
# This will wipe the current local database and recreate the tables and data from scratch.

echo "Iniciando restauração dos dados do Supabase Local..."
npx supabase db reset

if [ $? -eq 0 ]; then
  echo "✅ Restauração concluída com sucesso!"
  echo "Seus dados foram importados a partir do arquivo 'supabase/seed.sql'."
else
  echo "❌ Erro ao fazer a restauração. Verifique se o Docker e o Supabase Local estão rodando."
fi
