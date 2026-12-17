-- 中国象棋对局记录表（CloudBase PostgreSQL）
-- owner_id 由数据库按登录身份填充，前端不传；RLS 保证每个用户只能读写自己的对局

CREATE TABLE IF NOT EXISTS public.chess_games (
  id               BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id         TEXT        NOT NULL DEFAULT auth.uid(),
  owner_name       TEXT,
  result           TEXT        NOT NULL,
  difficulty       TEXT        NOT NULL,
  player_side      TEXT,
  moves            TEXT,
  move_count       INTEGER     DEFAULT 0,
  duration_seconds INTEGER     DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chess_games_owner_id ON public.chess_games(owner_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.chess_games TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.chess_games_id_seq TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chess_games TO anon;
GRANT USAGE, SELECT ON SEQUENCE public.chess_games_id_seq TO anon;
GRANT ALL ON public.chess_games TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.chess_games_id_seq TO service_role;

ALTER TABLE public.chess_games ENABLE ROW LEVEL SECURITY;

CREATE POLICY chess_games_select_own ON public.chess_games
  FOR SELECT TO authenticated, anon USING (owner_id = auth.uid());
CREATE POLICY chess_games_insert_own ON public.chess_games
  FOR INSERT TO authenticated, anon WITH CHECK (owner_id = auth.uid());
CREATE POLICY chess_games_update_own ON public.chess_games
  FOR UPDATE TO authenticated, anon USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY chess_games_delete_own ON public.chess_games
  FOR DELETE TO authenticated, anon USING (owner_id = auth.uid());
