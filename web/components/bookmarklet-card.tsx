'use client';

import { useEffect, useRef } from 'react';
import { bookmarkletHref } from '@/lib/bookmarklet';

// React refuses javascript: URLs in href, so it is set on the element directly.
// The origin is read in the browser: it is the public address of this site.
export function BookmarkletCard() {
  const link = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    link.current?.setAttribute('href', bookmarkletHref(window.location.origin));
  }, []);

  return (
    <div className="grid gap-3 t-small">
      <a
        ref={link}
        href="#"
        // Clicking it here would run it on Shiori itself; it is meant to be dragged.
        onClick={(event) => event.preventDefault()}
        className="justify-self-start inline-flex h-[34px] cursor-grab items-center rounded-lg border border-border-strong bg-card px-3 font-medium hover:bg-sunken"
        title="Arraste para a barra de favoritos"
      >
        Enviar ao Shiori
      </a>
      <ol className="grid list-decimal gap-1 pl-5 text-muted-foreground">
        <li>Arraste o botão acima para a barra de favoritos do navegador.</li>
        <li>Abra a vaga no Glassdoor (ou em outro site que bloqueie a leitura) e clique nele.</li>
        <li>A importação abre numa nova aba com o texto da vaga, pronto para revisar.</li>
      </ol>
      <p className="text-muted-foreground">
        Se o texto vier com muita coisa além da vaga, selecione só a descrição antes de clicar.
      </p>
    </div>
  );
}
