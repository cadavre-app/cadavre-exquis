/** A story's companion creature with a localized label (D-44). */
import { useTranslation } from 'react-i18next';
import type { CreatureKind } from '@cadavre/contract';
import { Creature } from './Creature';
import type { SkinKind } from './kit';

export function useCreatureName() {
  const { t } = useTranslation();
  return (kind: SkinKind) => t(`creatures.names.${kind}`);
}

export function StoryCreature({
  kind,
  size = 64,
  nudge = false,
  hint = false,
  pokeKey,
  className,
}: {
  kind: CreatureKind | 'leiche';
  size?: number;
  nudge?: boolean;
  /** Show the "tap me" bubble until the first tap. */
  hint?: boolean;
  pokeKey?: string | number;
  className?: string;
}) {
  const { t } = useTranslation();
  const name = t(`creatures.names.${kind}`);
  return (
    <Creature
      kind={kind}
      size={size}
      nudge={nudge}
      pokeKey={pokeKey}
      className={className}
      hint={hint ? t('creatures.hint') : undefined}
      label={t('creatures.tap', { name })}
    />
  );
}
