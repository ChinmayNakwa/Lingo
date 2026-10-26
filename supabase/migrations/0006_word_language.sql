-- Words in more than one language. Every word saved so far is English.
alter table public.words
  add column language text not null default 'en'
    check (language ~ '^[a-z]{2}$');

-- "Gift" is a different word in English and German.
alter table public.words
  drop constraint if exists words_word_key,
  add constraint words_language_word_key unique (language, word);

-- English stays lowercase; German nouns keep their capital.
alter table public.words
  drop constraint if exists words_word_check,
  add constraint words_word_check check (
    char_length(word) between 1 and 50
    and (language <> 'en' or word = lower(word))
  );
