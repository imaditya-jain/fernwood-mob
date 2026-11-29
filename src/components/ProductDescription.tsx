import { View } from "react-native";

import { Text } from "@/components/Text";
import { type DescriptionBlock, parseDescription, type Span } from "@/lib/description";
import { colors, fonts } from "@/theme/tokens";

const Spans = ({ spans }: { spans: Span[] }) => (
  <>
    {spans.map((span, index) => (
      <Text
        key={index}
        variant="body"
        style={span.bold ? { fontFamily: fonts.bodySemibold, color: colors.forest } : undefined}
      >
        {span.text}
      </Text>
    ))}
  </>
);

/** The long description from Shopify, drawn natively (headings, paragraphs and bullet lists). */
export function ProductDescription({ html }: { html: string }) {
  const blocks: DescriptionBlock[] = parseDescription(html);
  if (blocks.length === 0) return null;
  return (
    <View style={{ marginTop: 28, gap: 10 }}>
      {blocks.map((block, index) => {
        if (block.kind === "heading")
          return (
            <Text key={index} variant="title" accessibilityRole="header" style={{ marginTop: 14, fontSize: 20 }}>
              {block.spans.map((span) => span.text).join("")}
            </Text>
          );
        if (block.kind === "paragraph")
          return (
            <Text key={index} variant="body">
              <Spans spans={block.spans} />
            </Text>
          );
        return (
          <View key={index} style={{ gap: 8 }}>
            {block.items.map((item, itemIndex) => (
              <View key={itemIndex} style={{ flexDirection: "row", gap: 10 }}>
                <Text variant="body" style={{ color: colors.clay }}>
                  •
                </Text>
                <Text variant="body" style={{ flex: 1 }}>
                  <Spans spans={item} />
                </Text>
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}
