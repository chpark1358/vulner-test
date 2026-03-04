import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { applyVulnerabilityOverrides } from "../utils/vulnerabilityOverrides";
import type { Vulnerability } from "../types";

interface UseVulnerabilitiesResult {
  data: Vulnerability[] | null;
  loading: boolean;
  error: string | null;
}

export function useVulnerabilities(): UseVulnerabilitiesResult {
  const [data, setData] = useState<Vulnerability[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function fetchData() {
      try {
        setLoading(true);
        const { data: rows, error: fetchError } = await supabase
          .from("vulnerabilities")
          .select("*")
          .order("code", { ascending: true });

        if (fetchError) {
          throw fetchError;
        }

        if (mounted) {
          const typed = (rows as Vulnerability[]) ?? [];
          setData(applyVulnerabilityOverrides(typed));
        }
      } catch (err) {
        console.error(err);
        if (mounted) {
          setError("취약점 데이터를 불러오지 못했습니다.");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    fetchData();

    return () => {
      mounted = false;
    };
  }, []);

  return { data, loading, error };
}
