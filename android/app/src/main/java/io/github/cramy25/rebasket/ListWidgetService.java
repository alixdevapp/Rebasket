package io.github.cramy25.rebasket;

import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import org.json.JSONArray;
import org.json.JSONObject;

/** Fournit au widget ses lignes, une par produit à prendre. */
public class ListWidgetService extends RemoteViewsService {

    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Rows(getApplicationContext());
    }

    static final class Rows implements RemoteViewsFactory {

        private final Context context;
        private JSONArray items = new JSONArray();

        Rows(Context context) {
            this.context = context;
        }

        @Override
        public void onDataSetChanged() {
            JSONObject current = new WatchState(context).snapshot().optJSONObject("current");
            JSONArray saved = current == null ? null : current.optJSONArray("items");
            items = saved == null ? new JSONArray() : saved;
        }

        @Override
        public RemoteViews getViewAt(int position) {
            JSONObject item = items.optJSONObject(position);
            RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.widget_row);
            row.setTextViewText(R.id.row_name, item == null ? "" : item.optString("name"));
            row.setTextViewText(R.id.row_qty, item == null ? "" : SharedLists.quantityLabel(item.optString("qty")));
            row.setOnClickFillInIntent(R.id.row, new Intent());
            return row;
        }

        @Override
        public int getCount() {
            return items.length();
        }

        @Override
        public void onCreate() {}

        @Override
        public void onDestroy() {}

        @Override
        public RemoteViews getLoadingView() {
            return null;
        }

        @Override
        public int getViewTypeCount() {
            return 1;
        }

        @Override
        public long getItemId(int position) {
            return position;
        }

        @Override
        public boolean hasStableIds() {
            return false;
        }
    }
}
