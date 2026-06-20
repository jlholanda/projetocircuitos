const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Load env vars
const envPath = path.resolve(__dirname, '../.env');
const envContent = fs.readFileSync(envPath, 'utf-8');
const getEnv = (key) => {
  const match = envContent.match(new RegExp(`${key}="(.*?)"`));
  return match ? match[1] : process.env[key];
};

const LOCAL_URL = 'http://127.0.0.1:54321';
const LOCAL_KEY = getEnv('VITE_SUPABASE_ANON_KEY') || getEnv('VITE_SUPABASE_PUBLISHABLE_KEY'); // Will use the local one active in .env

// Cloud keys (to be configured before running)
const CLOUD_URL = getEnv('CLOUD_SUPABASE_URL');
const CLOUD_KEY = getEnv('CLOUD_SUPABASE_KEY');

if (!CLOUD_URL || !CLOUD_KEY) {
  console.error('Erro: CLOUD_SUPABASE_URL e CLOUD_SUPABASE_KEY devem estar definidos no .env para sincronizar com a nuvem.');
  process.exit(1);
}

const localSupabase = createClient(LOCAL_URL, LOCAL_KEY);
const cloudSupabase = createClient(CLOUD_URL, CLOUD_KEY);

async function syncData() {
  console.log('🔄 Iniciando sincronização: Local -> Nuvem');

  // 1. Sync Obstacles
  console.log('Baixando obstáculos do Local...');
  const { data: obstacles, error: obsErr } = await localSupabase.from('obstacles').select('*');
  if (obsErr) {
    console.error('Erro ao ler obstáculos locais:', obsErr);
  } else if (obstacles && obstacles.length > 0) {
    console.log(`Enviando ${obstacles.length} obstáculos para a Nuvem...`);
    const { error: uploadErr } = await cloudSupabase.from('obstacles').upsert(obstacles);
    if (uploadErr) console.error('Erro no upload de obstáculos:', uploadErr);
    else console.log('✅ Obstáculos sincronizados!');
  } else {
    console.log('Nenhum obstáculo para sincronizar.');
  }

  // 2. Sync Vibrations
  console.log('\nBaixando leituras de vibração do Local...');
  const { data: vibrations, error: vibErr } = await localSupabase.from('vibration_readings').select('*');
  if (vibErr) {
    console.error('Erro ao ler vibrações locais:', vibErr);
  } else if (vibrations && vibrations.length > 0) {
    console.log(`Enviando ${vibrations.length} vibrações para a Nuvem...`);
    const { error: uploadErr } = await cloudSupabase.from('vibration_readings').upsert(vibrations);
    if (uploadErr) console.error('Erro no upload de vibrações:', uploadErr);
    else console.log('✅ Vibrações sincronizadas!');
  } else {
    console.log('Nenhuma vibração para sincronizar.');
  }

  console.log('\n🎉 Sincronização concluída com sucesso!');
}

syncData();
