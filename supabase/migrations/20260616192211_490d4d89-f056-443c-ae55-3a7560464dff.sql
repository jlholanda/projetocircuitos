-- Scope Realtime channel subscriptions to the single 'obstacles-stream' topic
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read on obstacles-stream topic" ON realtime.messages;
CREATE POLICY "Allow read on obstacles-stream topic"
ON realtime.messages
FOR SELECT
TO anon, authenticated
USING (realtime.topic() = 'obstacles-stream');