/** The shells with a completion script. */
export const SHELL = { ZSH: 'zsh', BASH: 'bash' } as const;

/**
 * Where each shell's script sits in `dist/`. bash-completion finds a completion next to the command's `bin` folder by
 * exactly this path; zsh finds one only by the name `_<command>`.
 */
export const COMPLETION_FILE = {
  zsh: 'share/zsh/site-functions/_ykwallet',
  bash: 'share/bash-completion/completions/ykwallet',
} as const;

/**
 * Decides what to suggest, in the syntax zsh and bash 3.2 share. `_ykwallet_suggest` takes the word under the cursor,
 * then the words before it without `ykwallet`, and fills `suggestions` with `word:summary` entries; it fails when there
 * is nothing to suggest, or a word before the cursor is one ykwallet refuses. It reads the words as `core/router` does: a flag takes the next word as its value unless that
 * word starts with `-`. Bash splits `--flag=value` into three words, so a lone `=` keeps the flag waiting for its value.
 * The length of `flags` is checked first because bash before 4.4 refuses to read an empty array under `set -u`. Its
 * caller declares the variables of `_ykwallet_level` as local.
 */
export const SUGGEST_FUNCTION = `_ykwallet_suggest() {
  local current="$1" level='' typed=' ' due='' count=0 flag word
  shift
  suggestions=()
  _ykwallet_level "$level"
  for word in "$@"; do
    if [[ -n "$due" && "$word" != -* ]]; then
      [[ "$word" == '=' ]] || due=''
    elif [[ "\${#children[@]}" -gt 0 ]]; then
      level="$level $word"
      _ykwallet_level "$level" || return 1
    elif [[ "$word" == -* ]]; then
      flag="\${word%%=*}"
      typed="$typed$flag "
      due=''
      if [[ "$valued" == *" $flag "* ]]; then
        [[ "$word" == *=* ]] || due=1
      elif [[ "$plain" != *" $flag "* ]]; then
        return 1
      fi
    else
      count=$((count + 1))
    fi
  done
  if [[ -n "$due" ]]; then
    return 1
  elif [[ "$current" == -* ]]; then
    if [[ "\${#flags[@]}" -gt 0 ]]; then
      for word in "\${flags[@]}"; do
        [[ "$typed" == *" \${word%%:*} "* ]] || suggestions+=("$word")
      done
    fi
    [[ "$typed$count" != ' 0' ]] || suggestions+=("\${alone[@]}")
  elif [[ "\${#children[@]}" -gt 0 ]]; then
    suggestions=("\${children[@]}")
  else
    _ykwallet_words "$level/$count"
  fi
  [[ "\${#suggestions[@]}" -gt 0 ]]
}`;

/**
 * Connects the script to zsh, which shows the summaries. The last line runs the completion when zsh loads the file from
 * `fpath` on the first Tab, and registers it when the file is sourced instead.
 */
export const ZSH_ADAPTER = `_ykwallet() {
  local valued plain
  local -a children flags alone suggestions before
  before=("\${(@)words[2,CURRENT-1]}")
  (( CURRENT > 2 )) || before=()
  _ykwallet_suggest "$PREFIX" "\${before[@]}" || return 1
  _describe -V 'ykwallet' suggestions
}

if [[ "\${funcstack[1]}" == _ykwallet ]]; then _ykwallet "$@"; else compdef _ykwallet ykwallet; fi`;

/**
 * Connects the script to bash, which shows only the words. Without `-o default`, it never suggests file names. Bash
 * replaces only what is before the cursor, so the word under it is cut there.
 */
export const BASH_ADAPTER = `_ykwallet() {
  local valued plain word current="\${COMP_WORDS[COMP_CWORD]}" before="\${COMP_LINE:0:COMP_POINT}"
  local -a children flags alone suggestions
  COMPREPLY=()
  while [[ "$before" != *"$current" ]]; do
    current="\${current%?}"
  done
  _ykwallet_suggest "$current" "\${COMP_WORDS[@]:1:COMP_CWORD-1}" || return 0
  for word in "\${suggestions[@]}"; do
    word="\${word%%:*}"
    [[ "$word" != "$current"* ]] || COMPREPLY+=("$word")
  done
}

complete -F _ykwallet ykwallet`;
