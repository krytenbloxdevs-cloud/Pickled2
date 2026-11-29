(function () {
  const base = window.BOUNDED_SERVER;
  if (typeof base !== "string") return;
  const TOKEN_KEY = "bounded_token";

  const getToken = () => {
    try {
      return localStorage.getItem(TOKEN_KEY) || "";
    } catch (error) {
      return "";
    }
  };
  const setToken = (value) => {
    try {
      if (value) localStorage.setItem(TOKEN_KEY, value);
      else localStorage.removeItem(TOKEN_KEY);
    } catch (error) {}
  };

  async function post(path, body) {
    try {
      const token = getToken();
      const response = await fetch(base + "/api/" + path, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: JSON.stringify(body || {}),
      });
      const out = await response.json();
      if ("token" in out) setToken(out.token);
      return out.result || { data: null, error: { message: out.error || "Server error." } };
    } catch (error) {
      return {
        data: null,
        error: { message: "Can't reach the server. Check your connection.", code: "NETWORK" },
      };
    }
  }

  class RemoteQuery {
    constructor(table) {
      this.spec = { table, action: "select", filters: [], sorts: [], single: "many" };
    }
    select(cols) {
      if (cols) this.spec.cols = cols;
      this.spec.returning = true;
      return this;
    }
    insert(rows) {
      this.spec.action = "insert";
      this.spec.payload = rows;
      return this;
    }
    upsert(rows) {
      this.spec.action = "upsert";
      this.spec.payload = rows;
      return this;
    }
    update(values) {
      this.spec.action = "update";
      this.spec.payload = values;
      return this;
    }
    delete() {
      this.spec.action = "delete";
      return this;
    }
    eq(f, v) {
      this.spec.filters.push({ t: "eq", f, v });
      return this;
    }
    in(f, v) {
      this.spec.filters.push({ t: "in", f, v });
      return this;
    }
    or(expression) {
      const groups = String(expression)
        .split(/,(?=and\()/)
        .map((group) =>
          [...group.matchAll(/([\w]+)\.eq\.([^,)]+)/g)].map((match) => [match[1], match[2]]),
        )
        .filter((group) => group.length);
      this.spec.filters.push({ t: "or", groups });
      return this;
    }
    order(field, options) {
      this.spec.sorts.push({ field, ascending: !options || options.ascending !== false });
      return this;
    }
    limit(count) {
      this.spec.limit = count;
      return this;
    }
    single() {
      this.spec.single = "single";
      return this;
    }
    maybeSingle() {
      this.spec.single = "maybe";
      return this;
    }
    then(resolve, reject) {
      return post("query", this.spec).then(resolve, reject);
    }
  }

  const auth = {
    getSession: () => post("auth/session"),
    signInWithPassword: ({ email, password }) => post("auth/signIn", { email, password }),
    signUp: ({ email, password }) => post("auth/signUp", { email, password }),
    signOut: async () => {
      const out = await post("auth/signOut");
      setToken("");
      return out;
    },
    updateUser: (values) => post("auth/updateUser", values),
  };

  function channel() {
    let presence = {};
    return {
      on() {
        return this;
      },
      subscribe(callback) {
        (async () => {
          const session = (await auth.getSession()).data;
          if (!session || !session.session) return callback("CHANNEL_ERROR");
          const id = session.session.user.id;
          const profile =
            (await new RemoteQuery("profiles").select("username,avatar").eq("id", id).maybeSingle())
              .data || {};
          presence = { [id]: [{ n: profile.username || "You", a: profile.avatar || {} }] };
          callback("SUBSCRIBED");
        })();
        return this;
      },
      track() {
        return Promise.resolve("ok");
      },
      send() {
        return Promise.resolve({ status: "ok" });
      },
      presenceState() {
        return presence;
      },
    };
  }

  window.boundedLocalBackend = {
    auth,
    from: (table) => new RemoteQuery(table),
    rpc: (name, args) => post("rpc", { name, args }),
    channel,
    removeChannel: () => Promise.resolve("ok"),
  };
})();
