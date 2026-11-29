import { Option, Schema } from "effect"

// Every inbound id is decoded with this schema, because Postgres fails the query on text that is not a UUID.
export const PostId = Schema.String.check(Schema.isUUID())

export class Post extends Schema.Class<Post>("Post")({
	id: PostId,
	title: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(200)),
	body: Schema.String,
	publishedAt: Schema.OptionFromNullOr(Schema.Date),
	createdAt: Schema.Date,
	updatedAt: Schema.Date,
}) {
	get isPublished(): boolean {
		return Option.isSome(this.publishedAt)
	}
}
