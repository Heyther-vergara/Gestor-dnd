// La cuenta real en Supabase para `deleteMyData` (ADR 0034).

import type { SupabaseClient } from "@supabase/supabase-js";

import type { CloudAccount } from "../delete-my-data";

export function createSupabaseCloudAccount(
  supabase: SupabaseClient,
): CloudAccount {
  return {
    async hasAccount() {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      return data.session !== null;
    },
    async deleteAccount() {
      // La función solo puede borrar al usuario de esta sesión
      // (migración 20261203000000_delete_my_account.sql).
      const { error } = await supabase.rpc("delete_my_account");
      if (error) throw error;
    },
    async forgetSession() {
      // `local`: solo este navegador. El usuario ya no existe en el servidor,
      // así que no hay sesiones remotas que cerrar.
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
    },
  };
}
