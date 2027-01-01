"""village directory and parcel village codes"""

from alembic import op
import sqlalchemy as sa


revision = '0006'
down_revision = '0005'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table('lgd_villages',
    sa.Column('village_code', sa.Integer(), autoincrement=False, nullable=False),
    sa.Column('village_name', sa.String(length=255), nullable=False),
    sa.Column('subdistrict_code', sa.Integer(), nullable=False),
    sa.Column('subdistrict_name', sa.String(length=128), nullable=False),
    sa.Column('district_code', sa.Integer(), nullable=False),
    sa.PrimaryKeyConstraint('village_code')
    )
    op.create_index(op.f('ix_lgd_villages_district_code'), 'lgd_villages', ['district_code'], unique=False)
    op.add_column('parcels', sa.Column('village_lgd_code', sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column('parcels', 'village_lgd_code')
    op.drop_index(op.f('ix_lgd_villages_district_code'), table_name='lgd_villages')
    op.drop_table('lgd_villages')
