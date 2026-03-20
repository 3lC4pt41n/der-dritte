// ============================================================
// DER DRITTE – GFK Essence Card Component
// ============================================================
// Displays a structured essence card with up to 5 sections:
// Observation, Feelings, Needs, Common Ground, Next Step.
// Sections with null values are hidden (not shown as empty).

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getDateLocale } from '../i18n';
import { colors, spacing, typo, radii, shadows } from '../theme';
import type { EssenceCard } from '../types';

interface GfkEssenceCardProps {
  card: EssenceCard;
}

interface SectionProps {
  icon: string;
  titleKey: string;
  content: string | null;
}

function Section({ icon, titleKey, content }: SectionProps) {
  const { t } = useTranslation();

  if (!content) return null;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionHeader}>
        {icon} {t(titleKey)}
      </Text>
      <Text style={styles.sectionContent}>{content}</Text>
    </View>
  );
}

export default function GfkEssenceCard({ card }: GfkEssenceCardProps) {
  const dateLabel = new Date(card.created_at).toLocaleDateString(getDateLocale(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <View style={styles.card}>
      <Text style={styles.dateLabel}>{dateLabel}</Text>

      <Section icon="🔍" titleKey="gfkEssence.observation" content={card.observation} />
      <Section icon="💚" titleKey="gfkEssence.myFeeling" content={card.my_feelings} />
      <Section icon="🌱" titleKey="gfkEssence.myNeed" content={card.my_needs} />
      <Section icon="🤝" titleKey="gfkEssence.commonGround" content={card.common_ground} />
      <Section icon="👣" titleKey="gfkEssence.nextStep" content={card.next_step} />
      <Section icon="🛟" titleKey="gfkEssence.safeFrameReason" content={card.safe_frame_reason} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginVertical: spacing.sm,
    ...shadows.md,
  },
  dateLabel: {
    ...typo.caption,
    color: colors.textTertiary,
    marginBottom: spacing.md,
  },
  section: {
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  sectionHeader: {
    ...typo.overline,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  sectionContent: {
    ...typo.body,
    color: colors.textPrimary,
  },
});
