using LiteDB;
using Npgsql;
using System.Text.Json;
using JsonSerializer = System.Text.Json.JsonSerializer;

namespace CarCareTracker.Helper;

// Driver contacts, opt-outs and texts, kept in the same database as the shop records so
// they survive redeploys. Failures throw: texting must stop when consent can't be read.
public interface IOnwardStore
{
    T? Get<T>(string kind, string key) where T : class;
    List<T> List<T>(string kind) where T : class;
    bool TryAdd<T>(string kind, string key, T value) where T : class;
    void Put<T>(string kind, string key, T value) where T : class;
    void Delete(string kind, string key);
}

public sealed class LiteDbOnwardStore(ILiteDBHelper helper) : IOnwardStore
{
    private const string Table = "onwardrecords";

    private ILiteCollection<BsonDocument> Records()
    {
        var records = helper.GetLiteDB().GetCollection(Table);
        records.EnsureIndex("kind");
        return records;
    }

    private static BsonDocument Document<T>(string kind, string key, T value) => new()
    {
        ["_id"] = kind + "|" + key,
        ["kind"] = kind,
        ["data"] = JsonSerializer.Serialize(value)
    };

    private static T Read<T>(BsonDocument document) => JsonSerializer.Deserialize<T>(document["data"].AsString)!;

    public T? Get<T>(string kind, string key) where T : class
    {
        var found = Records().FindById(kind + "|" + key);
        return found is null ? null : Read<T>(found);
    }

    public List<T> List<T>(string kind) where T : class =>
        Records().Find(Query.EQ("kind", kind)).Select(Read<T>).ToList();

    public bool TryAdd<T>(string kind, string key, T value) where T : class
    {
        try
        {
            Records().Insert(Document(kind, key, value));
        }
        catch (LiteException ex) when (ex.ErrorCode == LiteException.INDEX_DUPLICATE_KEY)
        {
            return false;
        }
        helper.GetLiteDB().Checkpoint();
        return true;
    }

    public void Put<T>(string kind, string key, T value) where T : class
    {
        Records().Upsert(Document(kind, key, value));
        helper.GetLiteDB().Checkpoint();
    }

    public void Delete(string kind, string key)
    {
        Records().Delete(kind + "|" + key);
        helper.GetLiteDB().Checkpoint();
    }
}

public sealed class PostgresOnwardStore(IConfiguration config) : IOnwardStore
{
    private readonly NpgsqlDataSource source = NpgsqlDataSource.Create(config["POSTGRES_CONNECTION"]!);
    private volatile bool created;

    private NpgsqlCommand Command(string sql, string kind, string? key = null)
    {
        if (!created)
        {
            using var create = source.CreateCommand(
                "CREATE SCHEMA IF NOT EXISTS app; CREATE TABLE IF NOT EXISTS app.onwardrecords (kind TEXT NOT NULL, key TEXT NOT NULL, data JSONB NOT NULL, PRIMARY KEY (kind, key))");
            create.ExecuteNonQuery();
            created = true;
        }
        var command = source.CreateCommand(sql);
        command.Parameters.AddWithValue("kind", kind);
        if (key is not null) command.Parameters.AddWithValue("key", key);
        return command;
    }

    private static List<T> ReadAll<T>(NpgsqlCommand command)
    {
        var results = new List<T>();
        using var reader = command.ExecuteReader();
        while (reader.Read()) results.Add(JsonSerializer.Deserialize<T>((string)reader["data"])!);
        return results;
    }

    public T? Get<T>(string kind, string key) where T : class
    {
        using var command = Command("SELECT data FROM app.onwardrecords WHERE kind = @kind AND key = @key", kind, key);
        return ReadAll<T>(command).FirstOrDefault();
    }

    public List<T> List<T>(string kind) where T : class
    {
        using var command = Command("SELECT data FROM app.onwardrecords WHERE kind = @kind", kind);
        return ReadAll<T>(command);
    }

    private bool Write<T>(string kind, string key, T value, string conflict)
    {
        using var command = Command(
            "INSERT INTO app.onwardrecords (kind, key, data) VALUES (@kind, @key, CAST(@data AS jsonb)) " + conflict, kind, key);
        command.Parameters.AddWithValue("data", JsonSerializer.Serialize(value));
        return command.ExecuteNonQuery() == 1;
    }

    public bool TryAdd<T>(string kind, string key, T value) where T : class =>
        Write(kind, key, value, "ON CONFLICT (kind, key) DO NOTHING");

    public void Put<T>(string kind, string key, T value) where T : class =>
        Write(kind, key, value, "ON CONFLICT (kind, key) DO UPDATE SET data = EXCLUDED.data");

    public void Delete(string kind, string key)
    {
        using var command = Command("DELETE FROM app.onwardrecords WHERE kind = @kind AND key = @key", kind, key);
        command.ExecuteNonQuery();
    }
}
