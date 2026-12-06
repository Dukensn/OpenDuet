import {
  IconChevronRight,
  IconFileText,
  IconKey,
  IconPuzzle,
  IconShieldCheck,
} from "@tabler/icons-react";
import {
  createFileRoute,
  Link,
  type LinkOptions,
} from "@tanstack/react-router";
import {
  PageRows,
  PageSection,
  PageShell,
} from "@/components/layout/page-shell";
import { StaggerItem } from "@/components/layout/stagger";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Separator } from "@/components/ui/separator";
import { appConfig } from "@/lib/generated/application-config";

export const Route = createFileRoute("/_authed/admin/")({
  component: RouteComponent,
});

/**
 * Grouped by what the decision is about rather than by how the code is organised.
 *
 * "What Bots can reach" is the group an administrator arrives worrying about, so it goes first.
 * Everything in it either grants a capability or fences one in.
 */
const SECTIONS: {
  title: string;
  description: string;
  items: {
    description: string;
    icon: React.ComponentType<{ className?: string }>;
    linkOptions: LinkOptions;
    title: string;
  }[];
}[] = [
  /*
   * Amend3 shows only what a creator working alone needs. The team and enterprise screens (people,
   * enterprise controls, identity providers, audit, computers, team approvals, interface workshop)
   * are hidden here, not deleted: their routes still answer. See docs/fonctionnalites-en-reserve.md.
   */
  {
    title: "Ce que l'agent peut atteindre",
    description: `Ce que l'agent peut toucher en dehors d'${appConfig.brand.productName}, et ses limites.`,
    items: [
      {
        title: "Clés d'API",
        description:
          "Les clés des services utilisés : modèle d'IA, recherche web.",
        icon: IconKey,
        linkOptions: { to: "/admin/credentials" },
      },
      {
        title: "Limites",
        description: "Ce que l'agent ne doit jamais faire.",
        icon: IconShieldCheck,
        linkOptions: { to: "/admin/boundaries" },
      },
    ],
  },
  {
    title: "Ce que l'agent sait faire",
    description: "Les applications et les compétences qu'il peut utiliser.",
    items: [
      {
        title: "Applications",
        description: `Les services qu'${appConfig.brand.productName} peut joindre.`,
        icon: IconPuzzle,
        linkOptions: { to: "/admin/plugins" },
      },
      {
        title: "Compétences",
        description: "Des consignes nommées, à lancer avec /.",
        icon: IconFileText,
        linkOptions: { to: "/admin/skills" },
      },
    ],
  },
];

function RouteComponent() {
  return (
    <PageShell
      description="Les réglages de toute l'application. Un changement ici touche tous tes agents."
      title="Administration"
    >
      {SECTIONS.map((section) => (
        <PageSection
          description={section.description || undefined}
          key={section.title}
          title={section.title}
        >
          <PageRows>
            {section.items.map((item, index) => (
              <StaggerItem index={index} key={item.title}>
                {/*
                 * The whole row is the link, not a chevron somebody has to aim at: every row here
                 * goes exactly one place, so there is nothing else the row could mean.
                 */}
                <Item
                  render={(props) => <Link {...item.linkOptions} {...props} />}
                  size="sm"
                >
                  <ItemMedia>
                    <item.icon className="size-4 text-muted-foreground" />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>{item.title}</ItemTitle>
                    <ItemDescription>{item.description}</ItemDescription>
                  </ItemContent>
                  <IconChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Item>
                {index !== section.items.length - 1 && <Separator />}
              </StaggerItem>
            ))}
          </PageRows>
        </PageSection>
      ))}
    </PageShell>
  );
}
