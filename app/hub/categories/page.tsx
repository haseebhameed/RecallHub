import { redirect } from "next/navigation";
import { z } from "zod";
import { DataError } from "@/lib/data/errors";
import { createOwnerDataContext } from "@/lib/data/owner-context";
import { getTaxonomyWorkspace } from "@/lib/data/repositories";
import { HubSidebar } from "../_components/hub-sidebar";
import {
  assignCategory, assignTag, createCategory, createTag, removeCategoryAssignment,
  removeTagAssignment, updateCategory, updateTag,
} from "./actions";

const uuid = z.uuid();
const notices: Record<string, string> = {
  "category-created": "Category created.", "category-updated": "Category updated.",
  "tag-created": "Tag created.", "tag-updated": "Tag updated.",
  "category-assigned": "Category assignment saved.", "tag-assigned": "Tag assignment saved.",
  "assignment-removed": "Assignment removed; source content was preserved.",
  "invalid-category": "Check the category fields and try again.", "category-failed": "Category could not be saved. Its path may already exist.",
  "invalid-tag": "Check the tag name and try again.", "tag-failed": "Tag could not be saved. Its name may already exist.",
  "invalid-assignment": "Choose a valid conversation and label.", "assignment-failed": "Assignment could not be changed.",
};

type Search = Promise<{ category?: string | string[]; tag?: string | string[]; notice?: string | string[] }>;

export default async function CategoriesPage({ searchParams }: { searchParams: Search }) {
  let context;
  try {
    context = await createOwnerDataContext();
  } catch (error) {
    if (error instanceof DataError && error.kind === "unauthenticated") redirect("/login?next=%2Fhub%2Fcategories");
    throw error;
  }
  const query = await searchParams;
  const rawCategory = typeof query.category === "string" ? query.category : null;
  const rawTag = typeof query.tag === "string" ? query.tag : null;
  const categoryId = uuid.safeParse(rawCategory).success ? rawCategory : null;
  const tagId = uuid.safeParse(rawTag).success ? rawTag : null;
  const workspace = await getTaxonomyWorkspace(context, { categoryId, tagId });
  const noticeKey = typeof query.notice === "string" ? query.notice : "";
  const categoryNames = new Map(workspace.categories.map((item) => [item.id, item.breadcrumb]));
  const tagNames = new Map(workspace.tags.map((item) => [item.id, item.name]));

  return (
    <div className="dashboard-layout">
      <HubSidebar current="categories" />
      <main className="dashboard-main taxonomy-main">
        <header className="dashboard-header">
          <div><p className="eyebrow">Organization</p><h1>Categories & tags</h1><p>Build private paths, label conversations, and filter your library without changing original source content.</p></div>
          <div className="live-indicator"><span aria-hidden="true" /> Owner-managed</div>
        </header>
        {notices[noticeKey] ? <p className="taxonomy-notice" role="status">{notices[noticeKey]}</p> : null}
        {workspace.truncated ? <p className="taxonomy-warning">This workspace is showing a bounded subset. Search and pagination will expand in the dedicated search phase.</p> : null}

        <section className="taxonomy-grid" aria-label="Taxonomy controls">
          <article className="dashboard-panel taxonomy-panel">
            <div className="panel-heading"><div><p className="eyebrow">Hierarchy</p><h2>Category tree</h2></div><span>{workspace.categories.length} shown</span></div>
            <form action={createCategory} className="compact-form">
              <label>Name<input name="name" maxLength={120} required /></label>
              <label>Parent<select name="parentId"><option value="">Root category</option>{workspace.categories.map((item) => <option key={item.id} value={item.id}>{item.breadcrumb}</option>)}</select></label>
              <label>Hub<select name="kind" defaultValue="personal"><option value="personal">Personal knowledge</option><option value="development">Developer workspace</option></select></label>
              <button type="submit">Add category</button>
            </form>
            {workspace.categories.length === 0 ? <div className="empty-state compact"><strong>No categories yet</strong><p>Create the first root category above.</p></div> : (
              <ul className="taxonomy-tree">{workspace.categories.map((item) => (
                <li key={item.id} style={{ "--depth": item.depth } as React.CSSProperties}>
                  <div><strong>{item.name}</strong><span>{item.breadcrumb} · {item.kind}</span></div>
                  <details><summary>Edit</summary><form action={updateCategory} className="inline-edit-form">
                    <input type="hidden" name="categoryId" value={item.id} />
                    <label>Name<input name="name" defaultValue={item.name} maxLength={120} required /></label>
                    <label>Parent<select name="parentId" defaultValue={item.parent_id ?? ""}><option value="">Root category</option>{workspace.categories.filter((option) => option.id !== item.id).map((option) => <option key={option.id} value={option.id}>{option.breadcrumb}</option>)}</select></label>
                    <label>Hub<select name="kind" defaultValue={item.kind}><option value="personal">Personal knowledge</option><option value="development">Developer workspace</option></select></label>
                    <button type="submit">Save</button>
                  </form></details>
                </li>
              ))}</ul>
            )}
          </article>

          <article className="dashboard-panel taxonomy-panel">
            <div className="panel-heading"><div><p className="eyebrow">Labels</p><h2>Tags</h2></div><span>{workspace.tags.length} shown</span></div>
            <form action={createTag} className="compact-form single-row"><label>Name<input name="name" maxLength={80} required /></label><button type="submit">Add tag</button></form>
            {workspace.tags.length === 0 ? <div className="empty-state compact"><strong>No tags yet</strong><p>Add a concise reusable label above.</p></div> : (
              <ul className="tag-management-list">{workspace.tags.map((item) => <li key={item.id}><span>{item.name}</span><details><summary>Rename</summary><form action={updateTag}><input type="hidden" name="tagId" value={item.id} /><label className="sr-only" htmlFor={`tag-${item.id}`}>Rename {item.name}</label><input id={`tag-${item.id}`} name="name" defaultValue={item.name} maxLength={80} required /><button type="submit">Save</button></form></details></li>)}</ul>
            )}
          </article>
        </section>

        <section className="dashboard-panel assignment-panel" aria-labelledby="assign-title">
          <div className="panel-heading"><div><p className="eyebrow">Manual correction</p><h2 id="assign-title">Assign conversations</h2></div></div>
          {workspace.conversations.length === 0 ? <div className="empty-state compact"><strong>No matching conversations</strong><p>Clear filters or import conversations before assigning labels.</p></div> : (
            <div className="assignment-forms">
              <form action={assignCategory} className="compact-form"><label>Conversation<select name="conversationId" required>{workspace.conversations.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label><label>Category<select name="categoryId" required><option value="">Choose category</option>{workspace.categories.map((item) => <option key={item.id} value={item.id}>{item.breadcrumb}</option>)}</select></label><label className="check-field"><input type="checkbox" name="isPrimary" /> Primary category</label><button type="submit" disabled={workspace.categories.length === 0}>Assign category</button></form>
              <form action={assignTag} className="compact-form"><label>Conversation<select name="conversationId" required>{workspace.conversations.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label><label>Tag<select name="tagId" required><option value="">Choose tag</option>{workspace.tags.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><button type="submit" disabled={workspace.tags.length === 0}>Assign tag</button></form>
            </div>
          )}
        </section>

        <section className="dashboard-panel filtered-library" aria-labelledby="filtered-title">
          <div className="panel-heading"><div><p className="eyebrow">Library filter</p><h2 id="filtered-title">Conversations</h2></div><span>{workspace.conversations.length} shown</span></div>
          <form method="get" className="filter-form"><label>Category<select name="category" defaultValue={categoryId ?? ""}><option value="">All categories</option>{workspace.categories.map((item) => <option key={item.id} value={item.id}>{item.breadcrumb}</option>)}</select></label><label>Tag<select name="tag" defaultValue={tagId ?? ""}><option value="">All tags</option>{workspace.tags.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><button type="submit">Apply filters</button><a href="/hub/categories">Clear</a></form>
          <ul className="assignment-list">{workspace.conversations.map((conversation) => {
            const categoryLinks = workspace.categoryAssignments.filter((link) => link.conversation_id === conversation.id);
            const tagLinks = workspace.tagAssignments.filter((link) => link.conversation_id === conversation.id);
            return <li key={conversation.id}><div><strong>{conversation.title}</strong><span>{conversation.import_completeness} source import</span></div><div className="assignment-chips">
              {categoryLinks.map((link) => <form action={removeCategoryAssignment} key={link.id}><input type="hidden" name="linkId" value={link.id} /><button type="submit" title="Remove category assignment">{categoryNames.get(link.category_id) ?? "Category"}{link.is_primary ? " · primary" : ""} ×</button></form>)}
              {tagLinks.map((link) => <form action={removeTagAssignment} key={link.id}><input type="hidden" name="linkId" value={link.id} /><button type="submit" title="Remove tag assignment">#{tagNames.get(link.tag_id) ?? "tag"} ×</button></form>)}
              {categoryLinks.length + tagLinks.length === 0 ? <span>No labels assigned</span> : null}
            </div></li>;
          })}</ul>
        </section>
      </main>
    </div>
  );
}
