import { relations } from "drizzle-orm";
import {
	index,
	integer,
	pgTable,
	serial,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * Normalized 3NF PostgreSQL Schema for Hugging Face Design Studio
 * Multi-tenant scoping via `org_id` + Firebase Auth `uid` identity linkage.
 */

export const users = pgTable(
	"users",
	{
		id: serial("id").primaryKey(),
		uid: text("uid").notNull().unique(),
		email: text("email").notNull(),
		displayName: text("display_name").notNull(),
		role: text("role").notNull().default("architect"), // 'admin' | 'architect' | 'viewer'
		orgId: text("org_id").notNull().default("org-hf-land"),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [index("users_org_role_idx").on(table.orgId, table.role)],
);

export const hfDesignProjects = pgTable(
	"hf_design_projects",
	{
		id: serial("id").primaryKey(),
		orgId: text("org_id").notNull(),
		ownerUid: text("owner_uid")
			.notNull()
			.references(() => users.uid, { onDelete: "cascade" }),
		slug: text("slug").notNull(),
		title: text("title").notNull(),
		hfRepoId: text("hf_repo_id").notNull(),
		modality: text("modality").notNull().default("llm-chat"),
		hardwareTier: text("hardware_tier").notNull().default("l4-24gb"),
		servingMode: text("serving_mode").notNull().default("inference-providers"),
		designSystemTheme: text("design_system_theme")
			.notNull()
			.default("obsidian-gold"),
		license: text("license").notNull().default("apache-2.0"),
		status: text("status").notNull().default("draft"), // 'draft' | 'in-review' | 'published'
		summary: text("summary").notNull(),
		tagsJson: text("tags_json").notNull().default("[]"),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		uniqueIndex("hf_projects_org_slug_uidx").on(table.orgId, table.slug),
		index("hf_projects_org_modality_status_idx").on(
			table.orgId,
			table.modality,
			table.status,
		),
	],
);

export const hfDesignFeatures = pgTable(
	"hf_design_features",
	{
		id: serial("id").primaryKey(),
		orgId: text("org_id").notNull(),
		projectId: integer("project_id")
			.notNull()
			.references(() => hfDesignProjects.id, { onDelete: "cascade" }),
		category: text("category").notNull(), // 'model-card' | 'spaces-ui' | 'inference-widget' | 'dataset-viewer' | 'token-branding' | 'evaluation-badge'
		title: text("title").notNull(),
		specification: text("specification").notNull(),
		priority: text("priority").notNull().default("p1"), // 'p0' | 'p1' | 'p2'
		status: text("status").notNull().default("planned"), // 'planned' | 'in-progress' | 'verified'
		designTokensJson: text("design_tokens_json").notNull().default("{}"),
		updatedByUid: text("updated_by_uid").references(() => users.uid, {
			onDelete: "set null",
		}),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		index("hf_features_org_project_status_idx").on(
			table.orgId,
			table.projectId,
			table.status,
		),
	],
);

export const hfReviewNotes = pgTable(
	"hf_review_notes",
	{
		id: serial("id").primaryKey(),
		orgId: text("org_id").notNull(),
		projectId: integer("project_id")
			.notNull()
			.references(() => hfDesignProjects.id, { onDelete: "cascade" }),
		authorUid: text("author_uid")
			.notNull()
			.references(() => users.uid, { onDelete: "cascade" }),
		authorEmail: text("author_email").notNull(),
		body: text("body").notNull(),
		verdict: text("verdict").notNull().default("comment"), // 'comment' | 'approved' | 'changes-requested'
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(table) => [
		index("hf_reviews_org_project_created_idx").on(
			table.orgId,
			table.projectId,
			table.createdAt,
		),
	],
);

export const usersRelations = relations(users, ({ many }) => ({
	projects: many(hfDesignProjects),
	reviewNotes: many(hfReviewNotes),
}));

export const hfDesignProjectsRelations = relations(
	hfDesignProjects,
	({ one, many }) => ({
		owner: one(users, {
			fields: [hfDesignProjects.ownerUid],
			references: [users.uid],
		}),
		features: many(hfDesignFeatures),
		reviewNotes: many(hfReviewNotes),
	}),
);

export const hfDesignFeaturesRelations = relations(
	hfDesignFeatures,
	({ one }) => ({
		project: one(hfDesignProjects, {
			fields: [hfDesignFeatures.projectId],
			references: [hfDesignProjects.id],
		}),
		updatedBy: one(users, {
			fields: [hfDesignFeatures.updatedByUid],
			references: [users.uid],
		}),
	}),
);

export const hfReviewNotesRelations = relations(hfReviewNotes, ({ one }) => ({
	project: one(hfDesignProjects, {
		fields: [hfReviewNotes.projectId],
		references: [hfDesignProjects.id],
	}),
	author: one(users, {
		fields: [hfReviewNotes.authorUid],
		references: [users.uid],
	}),
}));
