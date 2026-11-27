import { useState } from "react";

const _createParser = (options: any) => ({
  parse: (val: any) => val,
  serialize: (val: any) => String(val),
  eq: (a: any, b: any) => a === b,
  withDefault: (val: any) => ({ ...options, defaultValue: val }),
  withOptions: function (_opts: any) {
    return this;
  },
});

export const NuqsAdapter = ({ children }: any) => children;

const baseParser = {
  parse: (v: any) => v,
  serialize: (v: any) => String(v),
  withDefault: function (v: any) {
    return { ...this, defaultValue: v };
  },
  withOptions: function (_opts: any) {
    return this;
  },
};

const _parseAsInteger = {
  ...baseParser,
  parse: (v: any) => parseInt(v, 10) || 0,
};

const _parseAsString = {
  ...baseParser,
  parse: (v: any) => String(v),
};

const _parseAsArrayOf = (_parser: any, _separator = ",") => ({
  ...baseParser,
  parse: (_v: any) => [],
});

type Parser<_T> = any;
type UseQueryStateOptions<_T> = any;

function _useQueryState(_key: string, options?: any) {
  // biome-ignore lint/correctness/useHookAtTopLevel: standalone nuqs mock
  const [state, setState] = useState(options?.defaultValue ?? null);
  const hook = [state, setState];
  // @ts-expect-error
  hook.withOptions = () => hook;
  return hook;
}

function _useQueryStates(parsers: any) {
  // biome-ignore lint/correctness/useHookAtTopLevel: standalone nuqs mock
  const [state, setState] = useState(() => {
    const initial: any = {};
    for (const key in parsers) {
      initial[key] = parsers[key]?.defaultValue;
    }
    return initial;
  });
  return [
    state,
    (updates: any) => setState((prev: any) => ({ ...prev, ...updates })),
  ];
}
